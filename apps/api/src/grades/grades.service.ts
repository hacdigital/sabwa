import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { computeFinalGrade, gradePredicate, weightsTotal } from '../common/lib/grades';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser, Tx } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GradesService {
  constructor(private prisma: PrismaService, private audit: AuditService, private access: TenantAccess) {}

  private async loadAssignment(tx: Tx, u: TenantUser, id: string, write: boolean) {
    const a = await tx.teachingAssignment.findUnique({ where: { id }, include: { class: true, subject: true, teacher: { include: { user: { select: { fullName: true } } } } } });
    if (!a) throw new NotFoundException('Penugasan tidak ditemukan');
    if (u.role === 'GURU' && a.teacherId !== u.teacherId) {
      // wali kelas boleh MELIHAT nilai kelas binaannya, tetapi tidak mengubahnya
      const home = u.teacherId && !write ? await this.access.homeroomClassId(tx, u.teacherId) : null;
      if (home !== a.classId) throw new ForbiddenException('Penugasan ini bukan milik Anda');
    }
    if (write && u.role !== 'GURU') throw new ForbiddenException('Nilai hanya dapat diubah oleh guru pengampu');
    return a;
  }

  /** Lembar nilai satu penugasan (kelas + mapel): komponen, nilai tiap siswa, dan nilai akhir tertimbang. */
  async sheet(u: TenantUser, assignmentId: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const a = await this.loadAssignment(tx, u, assignmentId, false);
      const cats = await tx.gradeCategory.findMany({ where: { assignmentId }, orderBy: { createdAt: 'asc' }, include: { records: true } });
      const students = await this.access.classStudents(tx, a.classId);
      const rows = students.map((s) => {
        const scores: Record<string, number | null> = {};
        cats.forEach((c) => { const r = c.records.find((x) => x.studentId === s.id); scores[c.id] = r ? Number(r.score) : null; });
        const final = computeFinalGrade(cats.map((c) => ({ weight: Number(c.weight), max: Number(c.maxScore), score: scores[c.id] })));
        return { id: s.id, name: s.fullName, nis: s.nis, scores, final, predicate: gradePredicate(final) };
      });
      const total = weightsTotal(cats.map((c) => ({ weight: Number(c.weight) })));
      return {
        assignment: { id: a.id, className: a.class.name, subject: a.subject.name, teacher: a.teacher.user.fullName },
        categories: cats.map((c) => ({ id: c.id, name: c.name, kind: c.kind, weight: Number(c.weight), maxScore: Number(c.maxScore) })),
        weightsTotal: total, weightsComplete: total === 100, students: rows,
        editable: u.role === 'GURU',
      };
    });
  }

  private async assertWeightRoom(tx: Tx, assignmentId: string, weight: number, ignoreId?: string) {
    const cats = await tx.gradeCategory.findMany({ where: { assignmentId, ...(ignoreId ? { id: { not: ignoreId } } : {}) } });
    const total = weightsTotal(cats.map((c) => ({ weight: Number(c.weight) })));
    if (total + weight > 100.0001) throw new BadRequestException(`Total bobot melebihi 100% (sisa ${(100 - total).toFixed(2)}%)`);
  }

  async createCategory(u: TenantUser, assignmentId: string, d: { name: string; kind?: string; weight: number; maxScore?: number }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.loadAssignment(tx, u, assignmentId, true);
      await this.assertWeightRoom(tx, assignmentId, d.weight);
      const c = await tx.gradeCategory.create({ data: { tenantId: u.tenantId, assignmentId, name: d.name.trim(), kind: d.kind ?? 'TUGAS', weight: d.weight, maxScore: d.maxScore ?? 100 } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'grade_category', entityId: c.id, data: d });
      return { id: c.id };
    });
  }

  async updateCategory(u: TenantUser, id: string, d: { name?: string; kind?: string; weight?: number; maxScore?: number }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const c = await tx.gradeCategory.findUnique({ where: { id } });
      if (!c) throw new NotFoundException('Komponen tidak ditemukan');
      await this.loadAssignment(tx, u, c.assignmentId, true);
      if (d.weight !== undefined) await this.assertWeightRoom(tx, c.assignmentId, d.weight, id);
      if (d.maxScore !== undefined && d.maxScore < Number(c.maxScore)) {
        const over = await tx.gradeRecord.count({ where: { categoryId: id, score: { gt: d.maxScore } } });
        if (over > 0) throw new ConflictException('Ada nilai yang melebihi skor maksimum baru');
      }
      await tx.gradeCategory.update({ where: { id }, data: d });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE', entity: 'grade_category', entityId: id, data: d });
      return { ok: true };
    });
  }

  async deleteCategory(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const c = await tx.gradeCategory.findUnique({ where: { id } });
      if (!c) throw new NotFoundException('Komponen tidak ditemukan');
      await this.loadAssignment(tx, u, c.assignmentId, true);
      if ((await tx.gradeRecord.count({ where: { categoryId: id } })) > 0) throw new ConflictException('Komponen sudah memiliki nilai dan tidak dapat dihapus');
      await tx.gradeCategory.delete({ where: { id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'DELETE', entity: 'grade_category', entityId: id });
      return { ok: true };
    });
  }

  /** Simpan nilai massal. score=null menghapus nilai. Setiap perubahan dicatat di grade_history. */
  async saveScores(u: TenantUser, categoryId: string, scores: { studentId: string; score: number | null; note?: string }[]) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const cat = await tx.gradeCategory.findUnique({ where: { id: categoryId } });
      if (!cat) throw new NotFoundException('Komponen tidak ditemukan');
      const a = await this.loadAssignment(tx, u, cat.assignmentId, true);
      const settings = await this.access.settings(tx, u.tenantId);
      const students = new Set((await this.access.classStudents(tx, a.classId)).map((s) => s.id));
      const max = Number(cat.maxScore);
      const lo = Number(settings.gradeMin);
      let changed = 0;
      for (const s of scores) {
        if (!students.has(s.studentId)) throw new BadRequestException('Terdapat siswa yang bukan anggota kelas ini');
        if (s.score != null && (s.score < lo || s.score > max)) throw new BadRequestException(`Nilai harus antara ${lo} dan ${max}`);
        const cur = await tx.gradeRecord.findUnique({ where: { categoryId_studentId: { categoryId, studentId: s.studentId } } });
        if (s.score == null) {
          if (cur) { await tx.gradeRecord.delete({ where: { id: cur.id } }); changed++; }
          continue;
        }
        if (cur && Number(cur.score) === s.score && (cur.note ?? '') === (s.note ?? '')) continue;
        if (cur) await tx.gradeRecord.update({ where: { id: cur.id }, data: { score: s.score, note: s.note || null, updatedBy: u.id } });
        else await tx.gradeRecord.create({ data: { tenantId: u.tenantId, categoryId, studentId: s.studentId, score: s.score, note: s.note || null, updatedBy: u.id } });
        if (!cur || Number(cur.score) !== s.score) {
          await tx.gradeHistory.create({ data: { tenantId: u.tenantId, categoryId, studentId: s.studentId, oldScore: cur ? cur.score : null, newScore: s.score, actorId: u.id } });
        }
        changed++;
      }
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'SAVE_SCORES', entity: 'grade_category', entityId: categoryId, data: { changed } });
      return { changed };
    });
  }

  async history(u: TenantUser, categoryId: string, studentId: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const cat = await tx.gradeCategory.findUnique({ where: { id: categoryId } });
      if (!cat) throw new NotFoundException('Komponen tidak ditemukan');
      await this.loadAssignment(tx, u, cat.assignmentId, false);
      const rows = await tx.gradeHistory.findMany({ where: { categoryId, studentId }, orderBy: { createdAt: 'desc' }, take: 50 });
      const users = await tx.user.findMany({ where: { id: { in: rows.map((r) => r.actorId) } }, select: { id: true, fullName: true } });
      const name = new Map(users.map((x) => [x.id, x.fullName]));
      return rows.map((r) => ({ id: r.id, from: r.oldScore === null ? null : Number(r.oldScore), to: Number(r.newScore), by: name.get(r.actorId) ?? '-', at: r.createdAt }));
    });
  }
}

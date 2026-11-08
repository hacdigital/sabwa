import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Menerjemahkan galat database menjadi respons HTTP yang jelas (bukan 500 dengan detail internal). */
@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientUnknownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private log = new Logger('Database');
  catch(e: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const msg = String(e?.message ?? '');
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Terjadi kesalahan pada server';

    if (msg.includes('schedule_teacher_no_overlap')) { status = 409; message = 'Jadwal bentrok: guru sudah mengajar pada jam tersebut'; }
    else if (msg.includes('schedule_class_no_overlap')) { status = 409; message = 'Jadwal bentrok: kelas sudah memiliki pelajaran pada jam tersebut'; }
    else if (msg.includes('homeroom_one_per_class_idx')) { status = 409; message = 'Kelas ini sudah memiliki wali kelas aktif'; }
    else if (msg.includes('homeroom_one_per_teacher_idx')) { status = 409; message = 'Guru ini sudah menjadi wali kelas lain pada tahun ajaran ini'; }
    else if (e?.code === 'P2002') { status = 409; message = 'Data sudah ada (duplikat)'; }
    else if (e?.code === 'P2025') { status = 404; message = 'Data tidak ditemukan'; }
    else if (e?.code === 'P2003') { status = 409; message = 'Data masih terhubung dengan data lain'; }
    else if (e instanceof Prisma.PrismaClientValidationError) { status = 400; message = 'Data tidak valid'; }
    else this.log.error(msg);

    res.status(status).json({ statusCode: status, message });
  }
}

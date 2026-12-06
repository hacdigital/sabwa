import { Module } from '@nestjs/common';
import { AcademicController } from './academic.controller';
import { AcademicService } from './academic.service';
import { PeopleController } from './people.controller';
import { PeopleService } from './people.service';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { TeachingController } from './teaching.controller';
import { TeachingService } from './teaching.service';

@Module({
  controllers: [AcademicController, PeopleController, TeachingController, SettingsController],
  providers: [AcademicService, PeopleService, TeachingService, SettingsService],
  exports: [SettingsService, PeopleService, AcademicService],
})
export class SchoolModule {}

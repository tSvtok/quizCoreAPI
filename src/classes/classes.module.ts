import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
import { Classe, ClasseSchema } from './schemas/class.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: Classe.name, schema: ClasseSchema }])],
  controllers: [ClassesController],
  providers: [ClassesService],
  exports: [ClassesService],
})
export class ClassesModule {}
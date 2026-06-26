import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

import { FeesService } from '../payments/fees.service';
import { CreateStudentDto } from './dto/create-student.dto';
import {
  QueryStudentsDto,
  SortOrder,
  StudentSortBy,
} from './dto/query-students.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { Student } from './entities/student.entity';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;

// Postgres error code for foreign_key_violation.
const FK_VIOLATION = '23503';

export interface PaginatedStudents {
  data: Student[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class StudentsService {
  private readonly logger = new Logger(StudentsService.name);

  constructor(
    @InjectRepository(Student)
    private readonly studentRepository: Repository<Student>,
    private readonly feesService: FeesService,
  ) {}

  async create(dto: CreateStudentDto): Promise<Student> {
    const student = this.studentRepository.create({
      fullName: dto.fullName,
      fatherName: dto.fatherName,
      phone: dto.phone,
      className: dto.className,
      // `fee` is stored as a numeric/decimal, which TypeORM models as a string.
      fee: dto.fee.toFixed(2),
      is_active: dto.isActive ?? true,
      enrolled_date: dto.enrolledDate ? new Date(dto.enrolledDate) : new Date(),
    });

    const saved = await this.studentRepository.save(student);

    // Generate this month's fee record immediately so a mid-month enrollee is
    // billable right away. Best-effort: a failure here must not fail the create
    // (the monthly cron / manual generation can still back-fill).
    try {
      await this.feesService.generateCurrentMonthForStudent(saved);
    } catch (error) {
      this.logger.warn(
        `Could not generate current-month fee for student ${saved.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    return saved;
  }

  async findAll(query: QueryStudentsDto): Promise<PaginatedStudents> {
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_LIMIT;
    const sortBy = query.sortBy ?? StudentSortBy.ENROLLED_DATE;
    const sortOrder = query.sortOrder ?? SortOrder.DESC;

    const qb = this.studentRepository.createQueryBuilder('student');

    if (query.search) {
      qb.andWhere(
        '(student.fullName ILIKE :search OR student.fatherName ILIKE :search OR student.phone ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    if (query.className) {
      qb.andWhere('student.className = :className', {
        className: query.className,
      });
    }

    if (query.isActive !== undefined) {
      qb.andWhere('student.is_active = :isActive', {
        isActive: query.isActive,
      });
    }

    // `sortBy` is constrained to the StudentSortBy enum, so interpolating it
    // into the column path is safe. A stable secondary sort on id keeps
    // pagination deterministic when the primary sort key has ties.
    qb.orderBy(`student.${sortBy}`, sortOrder).addOrderBy('student.id', 'ASC');

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: number): Promise<Student> {
    const student = await this.studentRepository.findOne({ where: { id } });

    if (!student) {
      throw new NotFoundException(`Student with id ${id} not found`);
    }

    return student;
  }

  async update(id: number, dto: UpdateStudentDto): Promise<Student> {
    // Load first so a missing student yields a clean 404 (and so we only touch
    // the fields actually provided in the PATCH).
    const student = await this.findOne(id);

    if (dto.fullName !== undefined) student.fullName = dto.fullName;
    if (dto.fatherName !== undefined) student.fatherName = dto.fatherName;
    if (dto.phone !== undefined) student.phone = dto.phone;
    if (dto.className !== undefined) student.className = dto.className;
    if (dto.fee !== undefined) student.fee = dto.fee.toFixed(2);
    if (dto.isActive !== undefined) student.is_active = dto.isActive;
    if (dto.enrolledDate !== undefined) {
      student.enrolled_date = new Date(dto.enrolledDate);
    }

    return this.studentRepository.save(student);
  }

  async remove(id: number): Promise<void> {
    const student = await this.findOne(id);

    try {
      await this.studentRepository.remove(student);
    } catch (error) {
      // A student with payment history cannot be hard-deleted because of the
      // fees_records foreign key. Surface a clear 409 and steer the caller
      // toward deactivation (PATCH isActive=false) instead of a 500.
      const driverError = (error as QueryFailedError)?.driverError as
        | { code?: string }
        | undefined;
      if (error instanceof QueryFailedError && driverError?.code === FK_VIOLATION) {
        throw new ConflictException(
          'Cannot delete a student with existing fee records. Deactivate the student instead.',
        );
      }
      throw error;
    }
  }
}

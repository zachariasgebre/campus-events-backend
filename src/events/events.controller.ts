import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  Res,
  UploadedFile,
  BadRequestException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { TimingInterceptor } from '../common/timing.interceptor';
import { AuthenticatedUser } from './event.policy';
import { AuthorizeEventAction } from './event-authorization.decorator';
import { EventAuthorizationGuard } from './event-authorization.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { EventsService } from './events.service';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/user.model';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { Throttle } from '@nestjs/throttler';

interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@ApiTags('events')
@ApiBearerAuth()
@Controller('events')
@UseInterceptors(TimingInterceptor)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('upcoming')
  findUpcoming(@Req() request: AuthenticatedRequest) {
    return this.eventsService.findUpcoming(request.user);
  }

  @Get()
  findAll(
    @Query() query: ListEventsQueryDto,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Req() request: AuthenticatedRequest,
  ) {
    query.page = page;
    query.limit = limit;
    return this.eventsService.findAll(query, request.user);
  }

  @Get(':id/sessions')
  findSessions(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.eventsService.findSessions(id, request.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.eventsService.findOne(id, request.user);
  }

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @UseGuards(EventAuthorizationGuard)
  @AuthorizeEventAction('create')
  create(@Body() dto: CreateEventDto, @Req() request: AuthenticatedRequest) {
    return this.eventsService.create(dto, request.user);
  }

  @Patch(':id')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  @UseGuards(RolesGuard)
  updateEvent(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEventDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.eventsService.update(request.user, id, dto);
  }

  @Delete(':id')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @UseGuards(EventAuthorizationGuard)
  @AuthorizeEventAction('delete')
  deleteEvent(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.eventsService.deleteEvent(id, request.user);
  }

  @Patch(':id/sessions/:sessionId')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  @UseGuards(RolesGuard)
  updateSession(
    @Param('id', ParseIntPipe) id: number,
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Body() dto: UpdateSessionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.eventsService.updateSession(id, sessionId, dto, request.user);
  }

  @Post(':id/poster')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  @UseGuards(RolesGuard)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] } })
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => {
      if (file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png') {
        callback(new BadRequestException('Only JPEG and PNG posters are allowed'), false);
        return;
      }
      callback(null, true);
    },
  }))
  async uploadPoster(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() request: AuthenticatedRequest,
  ) {
    if (!file) throw new BadRequestException('Poster file is required');
    if (file.size > 5 * 1024 * 1024) throw new PayloadTooLargeException('Poster must be 5 MB or smaller');
    return this.eventsService.savePoster(request.user, id, file);
  }

  @Get(':id/poster')
  async getPoster(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ) {
    const poster = await this.eventsService.getPoster(request.user, id);
    return response.sendFile(poster.path, { headers: { 'Content-Disposition': `inline; filename="${poster.filename}"` } });
  }
}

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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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
  @UseGuards(EventAuthorizationGuard)
  @AuthorizeEventAction('create')
  create(@Body() dto: CreateEventDto, @Req() request: AuthenticatedRequest) {
    return this.eventsService.create(dto, request.user);
  }

  @Patch(':id')
  @UseGuards(EventAuthorizationGuard)
  @AuthorizeEventAction('update')
  updateEvent(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEventDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.eventsService.updateEvent(id, dto, request.user);
  }

  @Delete(':id')
  @UseGuards(EventAuthorizationGuard)
  @AuthorizeEventAction('delete')
  deleteEvent(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.eventsService.deleteEvent(id, request.user);
  }

  @Patch(':id/sessions/:sessionId')
  @UseGuards(EventAuthorizationGuard)
  @AuthorizeEventAction('session:update')
  updateSession(
    @Param('id', ParseIntPipe) id: number,
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Body() dto: UpdateSessionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.eventsService.updateSession(id, sessionId, dto, request.user);
  }
}

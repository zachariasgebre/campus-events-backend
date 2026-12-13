import { Controller, Get, NotFoundException, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  getMyProfile(@Req() request: Request & { user: { id: number } }) {
    const user = this.users.getPublicById(request.user.id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}

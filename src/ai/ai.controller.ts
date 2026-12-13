import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user.model';
import { GenerateDescriptionDto } from './dto/generate-description.dto';
import { AiService } from './ai.service';

@ApiTags('ai')
@ApiBearerAuth()
@Controller('ai')
@Roles(UserRole.ADMIN, UserRole.ORGANIZER)
@UseGuards(RolesGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('event-description')
  generateDescription(@Body() dto: GenerateDescriptionDto) {
    return this.ai.generateEventDescription(dto.prompt);
  }
}

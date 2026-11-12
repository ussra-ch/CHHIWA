import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentActor, Public } from './access.js';
import type { Actor } from './access.js';
import {
  ChangePasswordDto,
  LoginDto,
  ProfileDto,
  RegisterDto,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }
  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  login(@Body() body: LoginDto) {
    return this.auth.login(body);
  }
  @Get('me') me(@CurrentActor() actor: Actor) {
    return this.auth.me(actor);
  }
  @Patch('me') profile(@CurrentActor() actor: Actor, @Body() body: ProfileDto) {
    return this.auth.profile(actor, body);
  }
  @Post('logout') @HttpCode(200) logout(@CurrentActor() actor: Actor) {
    return this.auth.logout(actor);
  }
  @Post('password')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  password(@CurrentActor() actor: Actor, @Body() body: ChangePasswordDto) {
    return this.auth.password(actor, body);
  }
}

import {
  Body,
  Controller,
  Post,
  UseGuards,
  Get,
  UseInterceptors,
  UploadedFile,
  Req,
  Res,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { VerifyPasswordDto } from './dto/verify-password.dto';
import { readCookie } from './read-cookie';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { FileInterceptor } from '@nestjs/platform-express/multer/interceptors/file.interceptor';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorators';
import type { CurrentUserInterface } from 'src/common/interfaces/current-user.interface';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Role } from 'src/common/enums/role.enum';
import { Roles } from 'src/common/decorators/roles.decorator';
import { uploadOptions } from 'src/aws/aws.multer-uploads';
import { SocialLoginDto } from './dto/social-login.dto';
import { SocialTokenService } from './social/social-token.service';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import { Throttle } from '@nestjs/throttler';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ThrottleByEmail } from './email-throttler.guard';
import { perMinute } from './throttle';

@Controller('auth/')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly social: SocialTokenService,
  ) {}

  @Throttle(perMinute(10))
  @Post('social/google')
  @HttpCode(200)
  async googleSignIn(@Body() dto: SocialLoginDto) {
    return this.authService.socialLogin(await this.social.verify('google', dto.idToken));
  }

  @Throttle(perMinute(10))
  @Post('social/apple')
  @HttpCode(200)
  async appleSignIn(@Body() dto: SocialLoginDto) {
    return this.authService.socialLogin(await this.social.verify('apple', dto.idToken), dto);
  }

  @Throttle(perMinute(5))
  @ThrottleByEmail()
  @Post('verify-email')
  async emailVerify(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyUser(dto.email, dto.code);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: CurrentUserInterface) {
    return this.authService.me(user);
  }

  @Throttle(perMinute(3))
  @ThrottleByEmail()
  @Post('resend-verification')
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Throttle(perMinute(10))
  @Post('signup')
  @UseInterceptors(FileInterceptor('image', uploadOptions))
  signup(@Body() dto: SignupDto, @UploadedFile() image?: Express.Multer.File) {
    return this.authService.signup(dto, image);
  }

  @Throttle(perMinute(5))
  @ThrottleByEmail()
  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Throttle(perMinute(30))
  @Post('refresh')
  refreshToken(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto);
  }

  @Throttle(perMinute(3))
  @ThrottleByEmail()
  @Post('forgot-password')
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.authService.forgotPassword(forgotPasswordDto.email);
  }

  @Throttle(perMinute(5))
  @ThrottleByEmail()
  @Post('verify-password')
  @HttpCode(200)
  async verifyPassword(
    @Body() dto: VerifyPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyPasswordResetOtp(dto);
    res.cookie('password_reset', result.resetToken, {
      httpOnly: true,
      secure: this.configService.get<string>('NODE_ENV') === 'production',
      sameSite: 'strict',
      maxAge: 10 * 60 * 1000,
      path: '/auth',
    });
    return { message: result.message };
  }

  @Throttle(perMinute(5))
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const resetToken = readCookie(req.headers.cookie, 'password_reset');
    if (!resetToken) {
      throw new UnauthorizedException(
        'Password reset session missing or expired',
      );
    }
    const result = await this.authService.resetPassword(dto, resetToken);
    res.clearCookie('password_reset', {
      httpOnly: true,
      secure: this.configService.get<string>('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: '/auth',
    });
    return result;
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER, Role.MANAGER, Role.ADMIN, Role.SUPERADMIN)
  logout(@CurrentUser() user: CurrentUserInterface, @Body() dto: LogoutDto) {
    return this.authService.logout(user.id, dto?.refreshToken);
  }
}

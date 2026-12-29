import { Controller, Get } from '@nestjs/common'
import { google } from './auth.js'

@Controller()
export class PublicController {
  @Get('health')
  health() {
    return { ok: true }
  }

  @Get('api/sign-in-options')
  signInOptions() {
    return { google: Boolean(google) }
  }
}

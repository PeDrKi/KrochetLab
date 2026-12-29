import { Controller, Get, Req, UseGuards } from '@nestjs/common'
import type { PatternSummary } from '@krochet/pattern'
import { prisma } from './prisma.js'
import { SessionGuard, type SignedInRequest } from './session.guard.js'

@Controller('api/patterns')
@UseGuards(SessionGuard)
export class PatternsController {
  // shortcut: returns every row, add paging when someone has hundreds of charts.
  @Get()
  async list(@Req() req: SignedInRequest): Promise<PatternSummary[]> {
    const rows = await prisma.pattern.findMany({
      where: { ownerId: req.userId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        status: true,
        revision: true,
        stitchTotal: true,
        thumbKey: true,
        updatedAt: true,
      },
    })
    return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }))
  }
}

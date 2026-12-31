import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common'
import { blankChart, chartDocSchema, checkRounds, partStitches, type Pattern, type PatternSummary, savePatternSchema } from '@krochet/pattern'
import { prisma } from './prisma.js'
import { SessionGuard, type SignedInRequest } from './session.guard.js'

const summary = {
  id: true,
  title: true,
  status: true,
  revision: true,
  stitchTotal: true,
  thumbKey: true,
  updatedAt: true,
} as const

// A malformed id is just a chart that does not exist.
const Id = () => Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 404 }))

@Controller('api/patterns')
@UseGuards(SessionGuard)
export class PatternsController {
  // shortcut: returns every row, add paging when someone has hundreds of charts.
  @Get()
  async list(@Req() req: SignedInRequest): Promise<PatternSummary[]> {
    const rows = await prisma.pattern.findMany({
      where: { ownerId: req.userId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: summary,
    })
    return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }))
  }

  @Post()
  async create(@Req() req: SignedInRequest): Promise<{ id: string }> {
    const doc = blankChart()
    const stitchTotal = partStitches(checkRounds(doc.parts[0]!.rounds, doc.palette.length))
    return prisma.pattern.create({ data: { ownerId: req.userId, title: '', doc, stitchTotal }, select: { id: true } })
  }

  @Get(':id')
  async read(@Req() req: SignedInRequest, @Id() id: string): Promise<Pattern> {
    const row = await prisma.pattern.findFirst({
      where: { id, ownerId: req.userId, deletedAt: null },
      select: { ...summary, doc: true },
    })
    if (!row) throw new NotFoundException()
    return { ...row, doc: chartDocSchema.parse(row.doc), updatedAt: row.updatedAt.toISOString() }
  }

  @Put(':id')
  async save(@Req() req: SignedInRequest, @Id() id: string, @Body() body: unknown): Promise<{ revision: number }> {
    const parsed = savePatternSchema.safeParse(body)
    if (!parsed.success) throw new BadRequestException()
    const { revision, ...data } = parsed.data
    const mine = { id, ownerId: req.userId, deletedAt: null }
    // The revision is part of the condition, so two tabs saving at once cannot both win.
    const { count } = await prisma.pattern.updateMany({
      where: { ...mine, revision },
      data: { ...data, revision: { increment: 1 } },
    })
    if (count) return { revision: revision + 1 }
    const current = await prisma.pattern.findFirst({ where: mine, select: { revision: true } })
    if (!current) throw new NotFoundException()
    throw new ConflictException(current)
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Req() req: SignedInRequest, @Id() id: string): Promise<void> {
    const { count } = await prisma.pattern.updateMany({
      where: { id, ownerId: req.userId, deletedAt: null },
      data: { deletedAt: new Date() },
    })
    if (!count) throw new NotFoundException()
  }
}

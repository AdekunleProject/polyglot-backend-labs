import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { FileUpload } from '../aws/aws.file-upload';

/** Catalogue pictures and profile photos. Receipts and refund evidence are never served here. */
const PUBLIC_FOLDERS = /^(products|variants|brands|users)\/[^/]/;

@SkipThrottle()
@Controller('media')
export class MediaController {
  constructor(private readonly files: FileUpload) {}

  @Get('*path')
  async serve(@Param('path') path: string | string[], @Res() res: Response) {
    const key = Array.isArray(path) ? path.join('/') : path;
    if (!PUBLIC_FOLDERS.test(key) || key.includes('..')) {
      throw new NotFoundException();
    }
    const file = await this.files.getObject(key);
    if (!file) {
      throw new NotFoundException();
    }
    res.set({
      'Content-Type': file.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Content-Type-Options': 'nosniff',
    });
    if (file.contentLength !== undefined) res.set('Content-Length', String(file.contentLength));
    if (file.etag) res.set('ETag', file.etag);
    file.body.on('error', () => res.destroy());
    file.body.pipe(res);
  }
}

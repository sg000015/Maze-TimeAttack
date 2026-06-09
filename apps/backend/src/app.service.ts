import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return {
      name: 'maze-timeattack-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}

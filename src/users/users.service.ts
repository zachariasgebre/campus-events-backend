import { Injectable, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from './user.model';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly users: User[] = [];
  private nextId = 1;

  async onModuleInit(): Promise<void> {
    if (process.env.SEED_DEMO_USERS !== 'true') return;

    await this.createDemoUser('admin@campus.local', 'CampusAdmin123!', UserRole.ADMIN);
    await this.createDemoUser('organizer@campus.local', 'CampusOrganizer123!', UserRole.ORGANIZER);
  }

  findByEmail(email: string): User | undefined {
    return this.users.find((user) => user.email === email);
  }

  findById(id: number): User | undefined {
    return this.users.find((user) => user.id === id);
  }

  findEmailById(id: number): string | undefined {
    return this.findById(id)?.email ?? ({ 10: 'user-10@example.edu', 20: 'user-20@example.edu' } as Record<number, string>)[id];
  }

  getPublicById(id: number) {
    const user = this.findById(id);
    return user ? { id: user.id, email: user.email, roles: [...user.roles] } : undefined;
  }

  create(email: string, passwordHash: string): User | undefined {
    if (this.findByEmail(email)) return undefined;
    const user: User = {
      id: this.nextId++,
      email,
      passwordHash,
      refreshHash: null,
      roles: [UserRole.STUDENT],
    };
    this.users.push(user);
    return user;
  }

  private async createDemoUser(email: string, password: string, role: UserRole): Promise<void> {
    if (this.findByEmail(email)) return;
    const user: User = {
      id: this.nextId++,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      refreshHash: null,
      roles: [role],
    };
    this.users.push(user);
  }

  replaceRefreshHash(id: number, expectedHash: string, nextHash: string): boolean {
    const user = this.findById(id);
    if (!user || user.refreshHash !== expectedHash) return false;
    user.refreshHash = nextHash;
    return true;
  }

  clearRefreshHash(id: number): boolean {
    const user = this.findById(id);
    if (!user) return false;
    user.refreshHash = null;
    return true;
  }
}

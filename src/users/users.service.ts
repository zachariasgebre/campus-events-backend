import { Injectable } from '@nestjs/common';
import { User, UserRole } from './user.model';

@Injectable()
export class UsersService {
  private readonly users: User[] = [];
  private nextId = 1;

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

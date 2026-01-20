import { UserConfig as UserConfigType, UsersConfig } from '../config/types';

export class UserConfigManager {
  private users: Map<string, UserConfigType>;

  constructor(usersConfig: UsersConfig) {
    this.users = new Map();
    this.loadUsers(usersConfig);
  }

  private loadUsers(usersConfig: UsersConfig): void {
    usersConfig.users.forEach((user) => {
      this.users.set(user.username, user);
    });
  }

  public getUser(username: string): UserConfigType | undefined {
    return this.users.get(username);
  }

  public getAllUsers(): UserConfigType[] {
    return Array.from(this.users.values());
  }

  public hasUser(username: string): boolean {
    return this.users.has(username);
  }

  public getUserCount(): number {
    return this.users.size;
  }

  public reload(usersConfig: UsersConfig): void {
    this.users.clear();
    this.loadUsers(usersConfig);
  }
}

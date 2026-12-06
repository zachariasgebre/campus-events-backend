import { EventPolicy } from './event.policy';
import { Event } from './event.model';
import { UserRole } from '../users/user.model';

describe('EventPolicy', () => {
  const policy = new EventPolicy();
  const roles = [UserRole.ADMIN, UserRole.ORGANIZER, UserRole.STUDENT];

  it.each(roles.flatMap((role) => [true, false].flatMap((owner) => [true, false].map((published) => ({ role, owner, published })))))(
    '$role canManage=$owner published=$published follows resource policy', ({ role, owner, published }) => {
      const user = { id: 10, email: 'user@example.edu', roles: [role] };
      const event: Event = { id: 1, title: 'Event', description: '', location: '', eventDate: '', category: '', isPublished: published, organizerId: owner ? 10 : 20 };
      expect(policy.canManage(user, event)).toBe(role === UserRole.ADMIN || (role === UserRole.ORGANIZER && owner));
      expect(policy.canView(user, event)).toBe(published || role === UserRole.ADMIN || (role === UserRole.ORGANIZER && owner));
    },
  );
});

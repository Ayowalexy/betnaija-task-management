import type { ReactElement } from 'react';
import type { UserStatus } from '@/types/index.js';
import { Badge } from '@/components/ui/index.js';

const LABELS: Record<UserStatus, string> = { active: 'Active', suspended: 'Disabled', removed: 'Removed' };

export function UserStatusBadge({ status }: { status: UserStatus }): ReactElement {
  return (
    <Badge variant={status === 'active' ? 'success' : status === 'suspended' ? 'warning' : 'error'} size="sm" dot>
      {LABELS[status] ?? status}
    </Badge>
  );
}

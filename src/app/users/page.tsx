import { users } from '@/lib/data';
import { columns } from './components/columns';
import { DataTable } from './components/data-table';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export default function UsersPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Users" description="Manage all user accounts.">
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create User
        </Button>
      </PageHeader>
      <DataTable columns={columns} data={users} />
    </div>
  );
}

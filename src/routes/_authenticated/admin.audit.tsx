import {createFileRoute} from '@tanstack/react-router';
import {ActivityPanel} from '@/components/admin/ActivityPanel';
import {adminHead} from '@/lib/admin-permissions';
export const Route=createFileRoute('/_authenticated/admin/audit')({head:()=>adminHead('Audit Logs'),component:()=> <div><h1 className="text-3xl font-bold text-navy">Audit Logs</h1><ActivityPanel full/></div>});

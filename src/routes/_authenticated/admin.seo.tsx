import { createFileRoute } from '@tanstack/react-router';
import { PageBuilder } from '@/components/admin/PageBuilder';
import { adminHead } from '@/lib/admin-permissions';
export const Route=createFileRoute('/_authenticated/admin/seo')({head:()=>adminHead('SEO Management'),component:()=> <PageBuilder pageKey="seo" title="SEO Management" module="seo"/>});

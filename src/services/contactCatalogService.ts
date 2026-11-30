import { ContactGroup } from '../types';
import { getSupabase } from './supabaseClient';

/**
 * Danh mục và phân nhóm CÔNG KHAI. Không liên quan tới phân quyền tin nhắn nội bộ.
 * Không lưu trữ endpoint Push hoặc thực hiện thao tác ghi.
 */
export interface GroupMembershipDetail { displayTitle: string; sortRank: number; }
export interface ContactCatalog {
  groups: ContactGroup[];
  memberships: Record<string, string[]>;
  details: Record<string, Record<string, GroupMembershipDetail>>;
}

export async function fetchContactCatalog(): Promise<ContactCatalog> {
  const db = getSupabase();
  if (!db) return { groups: [], memberships: {}, details: {} };

  const [groupsResult, membersResult] = await Promise.all([
    db.from('contact_groups').select('id,name,sort_order,is_active,is_public').eq('is_active', true).eq('is_public', true).order('sort_order').order('name'),
    db.from('contact_group_memberships').select('contact_id,group_id,display_title,sort_rank'),
  ]);

  // Production V2 chưa có bảng mới: giữ nguyên danh bạ cũ, không để giao diện lỗi.
  if (groupsResult.error || membersResult.error) {
    console.warn('[ContactCatalog] Không đọc được danh mục nhóm; giữ bộ lọc cũ.',
      groupsResult.error?.message || membersResult.error?.message);
    return { groups: [], memberships: {} };
  }

  const groups: ContactGroup[] = (groupsResult.data || []).map((g: any) => ({
    id: String(g.id),
    name: String(g.name),
    sortOrder: Number(g.sort_order || 0),
    isActive: Boolean(g.is_active),
    isPublic: Boolean(g.is_public),
  }));
  const allowed = new Set(groups.map(g => g.id));
  const memberships: Record<string, string[]> = {};
  const details: Record<string, Record<string, GroupMembershipDetail>> = {};

  for (const item of membersResult.data || []) {
    const groupId = String(item.group_id);
    if (!allowed.has(groupId)) continue;
    const contactId = String(item.contact_id);
    (memberships[contactId] ||= []).push(groupId);
    (details[contactId] ||= {})[groupId] = {
      displayTitle: String(item.display_title || '').trim(),
      sortRank: Number(item.sort_rank ?? 100),
    };
  }

  return { groups, memberships, details };
}

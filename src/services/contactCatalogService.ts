import { ContactGroup } from '../types';
import { getSupabase } from './supabaseClient';

/**
 * Danh mục và phân nhóm CÔNG KHAI. Không liên quan tới phân quyền tin nhắn nội bộ.
 * Không lưu trữ endpoint Push hoặc thực hiện thao tác ghi.
 */
export interface GroupMembershipDetail { displayTitle: string; sortRank: number; }
export interface IndependentGroupContact {
  id:string;
  groupId:string;
  hoTen:string;
  khuPho:string;
  chucDanh:string;
  soDienThoai:string;
  diaChi:string;
  sortRank:number;
}
export interface ContactCatalog {
  groups: ContactGroup[];
  memberships: Record<string, string[]>;
  details: Record<string, Record<string, GroupMembershipDetail>>;
  independentContacts: IndependentGroupContact[];
}

export async function fetchContactCatalog(): Promise<ContactCatalog> {
  const db = getSupabase();
  if (!db) return { groups: [], memberships: {}, details: {}, independentContacts: [] };

  const [groupsResult, membersResult, peopleResult] = await Promise.all([
    db.from('contact_groups').select('id,name,sort_order,is_active,is_public').eq('is_active', true).eq('is_public', true).order('sort_order').order('name'),
    db.from('contact_group_memberships').select('contact_id,group_id,display_title,sort_rank'),
    db.from('contact_group_people').select('id,group_id,ho_ten,khu_pho,chuc_danh,so_dien_thoai,dia_chi,sort_rank').eq('is_public',true),
  ]);

  // Production V2 chưa có bảng mới: giữ nguyên danh bạ cũ, không để giao diện lỗi.
  if (groupsResult.error || membersResult.error) {
    console.warn('[ContactCatalog] Không đọc được danh mục nhóm; giữ bộ lọc cũ.',
      groupsResult.error?.message || membersResult.error?.message);
    return { groups: [], memberships: {}, details: {}, independentContacts: [] };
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

  const independentContacts: IndependentGroupContact[] = [];
  if (peopleResult.error) console.warn('[ContactCatalog] Bảng danh sách độc lập chưa sẵn sàng:',peopleResult.error.message);
  for (const p of peopleResult.data || []) {
    if (!allowed.has(String(p.group_id))) continue;
    const refId = 'ext-' + String(p.id);
    const groupId = String(p.group_id);
    (memberships[refId] ||= []).push(groupId);
    (details[refId] ||= {})[groupId] = {
      displayTitle: String(p.chuc_danh || ''),
      sortRank: Number(p.sort_rank ?? 100)
    };
    independentContacts.push({
      id:refId, groupId, hoTen:String(p.ho_ten),
      khuPho:String(p.khu_pho||''), chucDanh:String(p.chuc_danh||''),
      soDienThoai:String(p.so_dien_thoai||''), diaChi:String(p.dia_chi||''),
      sortRank:Number(p.sort_rank??100)
    });
  }
  return { groups, memberships, details, independentContacts };
}

import React, { useEffect, useState } from 'react';
import { X, Users, ShieldCheck, Save, Plus, LogOut } from 'lucide-react';
import { Personnel } from '../types';
import { getSupabase } from '../services/supabaseClient';

type GroupRow = { id:string; name:string; sort_order:number; is_active:boolean; is_public:boolean };
type MemberRow = { contact_id:number; group_id:string; display_title:string|null; sort_rank:number };

interface Props {
  personnelList: Personnel[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}
const CORE_GROUP_IDS = new Set(['bi-thu-chi-bo','dai-dien-cap-uy','canh-sat-khu-vuc']);

export const ContactGroupManager: React.FC<Props> = ({ personnelList, onClose, onSaved }) => {
  const db = getSupabase();
  const [isManager,setIsManager] = useState(false);
  const [authChecked,setAuthChecked] = useState(false);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [groups,setGroups] = useState<GroupRow[]>([]);
  const [members,setMembers] = useState<MemberRow[]>([]);
  const [groupId,setGroupId] = useState('');
  const [name,setName] = useState('');
  const [sortOrder,setSortOrder] = useState(100);
  const [isActive,setIsActive] = useState(true);
  const [isPublic,setIsPublic] = useState(true);
  const [newGroupName,setNewGroupName] = useState('');
  const [contactSearch,setContactSearch] = useState('');
  const [selectedIds,setSelectedIds] = useState<string[]>([]);
  const [labels,setLabels] = useState<Record<string,string>>({});
  const [ranks,setRanks] = useState<Record<string,number>>({});
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');

  const load = async () => {
    if (!db) return;
    const [a,b] = await Promise.all([
      db.from('contact_groups').select('id,name,sort_order,is_active,is_public').order('sort_order').order('name'),
      db.from('contact_group_memberships').select('contact_id,group_id,display_title,sort_rank')
    ]);
    if (a.error || b.error) throw new Error(a.error?.message || b.error?.message || 'Không tải được danh mục');
    setGroups((a.data || []) as GroupRow[]);
    setMembers((b.data || []) as MemberRow[]);
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!db) return;
        const { data, error } = await db.auth.getUser();
        if (error) throw error;
        const allowed = data.user?.app_metadata?.contact_catalog_admin === true ||
                        data.user?.app_metadata?.contact_catalog_admin === 'true';
        if (alive) {
          setIsManager(Boolean(allowed));
          if (allowed) await load();
        }
      } catch (e) { if (alive) setNotice(e instanceof Error ? e.message : 'Lỗi xác thực'); }
      finally { if (alive) setAuthChecked(true); }
    })();
    return () => { alive=false; };
  }, []);

  const chooseGroup = (id:string) => {
    const g = groups.find(row => row.id === id);
    setGroupId(id);
    setName(g?.name || '');
    setSortOrder(g?.sort_order ?? 100);
    setIsActive(g?.is_active ?? true);
    setIsPublic(g?.is_public ?? true);
    const own = members.filter(m => m.group_id === id);
    setSelectedIds(own.map(m => String(m.contact_id)));
    setLabels(Object.fromEntries(own.map(m => [String(m.contact_id),m.display_title || ''])));
    setRanks(Object.fromEntries(own.map(m => [String(m.contact_id),m.sort_rank ?? 100])));
    setNotice('');
  };

  const login = async (e:React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setBusy(true); setNotice('');
    try {
      const { error } = await db.auth.signInWithPassword({ email:email.trim(),password });
      setPassword('');
      if (error) throw error;
      const result = await db.auth.getUser();
      const allowed = result.data.user?.app_metadata?.contact_catalog_admin === true ||
                      result.data.user?.app_metadata?.contact_catalog_admin === 'true';
      setIsManager(Boolean(allowed));
      if (!allowed) setNotice('Tài khoản đã đăng nhập nhưng chưa được cấp quyền quản trị danh mục trên Staging.');
      else { await load(); setNotice('Đăng nhập quản trị thành công.'); }
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Không thể đăng nhập'); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    if (!db) return;
    await db.auth.signOut();
    setIsManager(false);setGroups([]);setMembers([]);setGroupId('');
    setNotice('Đã đăng xuất.');
  };

  const createGroup = async () => {
    if (!db || !isManager) return;
    const clean = newGroupName.trim();
    if (clean.length < 2 || clean.length > 100) return setNotice('Tên nhóm cần từ 2 đến 100 ký tự.');
    if (groups.some(g => g.name.toLocaleLowerCase('vi') === clean.toLocaleLowerCase('vi'))) return setNotice('Tên nhóm đã tồn tại.');
    setBusy(true);setNotice('');
    try {
      // Chỉ tạo id custom; nhóm hệ thống được bảo vệ bằng policy ở database.
      const slug = clean.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase()
        .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,35) || 'nhom';
      const id = 'custom-' + slug + '-' + Math.random().toString(36).slice(2,8);
      const {error} = await db.from('contact_groups').insert({id,name:clean,sort_order:100,is_active:true,is_public:true});
      if (error) throw error;
      await load();setNewGroupName('');setNotice('Đã tạo nhóm trên Staging.');await onSaved();
    } catch(e) { setNotice(e instanceof Error ? e.message : 'Tạo nhóm thất bại'); }
    finally {setBusy(false);}
  };

  const saveGroup = async () => {
    if (!db || !isManager || !groupId) return;
    if (CORE_GROUP_IDS.has(groupId)) return setNotice('Nhóm hệ thống được bảo vệ, không sửa bằng biểu mẫu này.');
    if (name.trim().length < 2) return setNotice('Tên nhóm quá ngắn.');
    setBusy(true);setNotice('');
    try {
      const {error} = await db.from('contact_groups').update({
        name:name.trim(),sort_order:sortOrder,is_active:isActive,is_public:isPublic
      }).eq('id',groupId);
      if (error) throw error;
      await load();await onSaved();setNotice('Đã lưu thông tin nhóm.');
    } catch(e) {setNotice(e instanceof Error ? e.message : 'Lưu thất bại');}
    finally {setBusy(false);}
  };

  const saveMembers = async () => {
    if (!db || !isManager || !groupId || CORE_GROUP_IDS.has(groupId)) return;
    setBusy(true);setNotice('');
    try {
      const previous = members.filter(m => m.group_id === groupId);
      const oldSet = new Set(previous.map(m => String(m.contact_id)));
      const newSet = new Set(selectedIds);
      const added = selectedIds.filter(id => !oldSet.has(id));
      const removed = previous.filter(m => !newSet.has(String(m.contact_id)));
      if (added.length) {
        const {error} = await db.from('contact_group_memberships').insert(
          added.map(id => ({
            contact_id:Number(id),group_id:groupId,
            display_title:labels[id]?.trim() || null,sort_rank:ranks[id] ?? 100
          }))
        );
        if (error) throw error;
      }
      if (removed.length) {
        const {error} = await db.from('contact_group_memberships')
          .delete().eq('group_id',groupId).in('contact_id',removed.map(m => m.contact_id));
        if (error) throw error;
      }
      for (const item of previous.filter(m => newSet.has(String(m.contact_id)))) {
        const id = String(item.contact_id);
        const nextLabel = labels[id]?.trim() || null;
        const nextRank = ranks[id] ?? 100;
        if ((item.display_title || null) === nextLabel && item.sort_rank === nextRank) continue;
        const {error} = await db.from('contact_group_memberships')
          .update({display_title:nextLabel,sort_rank:nextRank})
          .eq('group_id',groupId).eq('contact_id',item.contact_id);
        if (error) throw error;
      }
      await load();await onSaved();
      setNotice('Đã lưu phân công thành viên. Tổng danh bạ không thay đổi.');
    } catch(e) {setNotice('Chưa lưu hết thay đổi: '+(e instanceof Error?e.message:'Lỗi không xác định')+'. Hãy tải lại danh mục để đối chiếu.');}
    finally {setBusy(false);}
  };

  const filteredContacts = personnelList.filter(p => {
    const key = contactSearch.trim().toLocaleLowerCase('vi');
    return !key || (p.hoTen + ' ' + p.khuPho).toLocaleLowerCase('vi').includes(key);
  });
  const isCore = CORE_GROUP_IDS.has(groupId);

  return <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/60 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Quản trị nhóm liên hệ">
    <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b pb-3">
        <div><h2 className="flex items-center gap-2 text-lg font-black text-red-900"><Users size={20}/> QUẢN TRỊ NHÓM LIÊN HỆ</h2>
          <p className="text-xs text-slate-500">Chỉ dành cho Supabase Staging • Không chỉnh sửa danh bạ gốc hoặc quyền nhắn tin nội bộ</p></div>
        <button onClick={onClose} className="rounded p-2 hover:bg-slate-100" aria-label="Đóng"><X size={20}/></button>
      </div>
      {notice && <p role="status" className="my-3 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">{notice}</p>}
      {!db ? <p className="py-6 text-sm">Chưa có kết nối Supabase.</p> :
      !authChecked ? <p className="py-6 text-sm">Đang kiểm tra quyền quản trị...</p> :
      !isManager ? <form className="mx-auto max-w-md space-y-3 py-6" onSubmit={login}>
        <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={17}/> Đăng nhập tài khoản Supabase Auth được cấp quyền quản lý nhóm</p>
        <input type="email" required autoComplete="username" placeholder="Email quản trị Staging" value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded border p-2 text-sm"/>
        <input type="password" required autoComplete="current-password" placeholder="Mật khẩu" value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded border p-2 text-sm"/>
        <button disabled={busy} className="rounded bg-red-800 px-4 py-2 text-sm font-bold text-white">Đăng nhập</button>
        <p className="text-xs text-slate-500">Không sử dụng mật khẩu quản trị Tiện ích cũ. Tài khoản phải được cấp quyền contact_catalog_admin ở máy chủ.</p>
      </form> : <div className="mt-4 space-y-4">
        <div className="flex justify-end"><button onClick={logout} className="flex items-center gap-2 text-xs text-slate-600"><LogOut size={15}/> Đăng xuất quản trị</button></div>
        <section className="rounded-lg border bg-slate-50 p-3">
          <h3 className="mb-2 text-sm font-bold">Tạo nhóm liên hệ mới</h3>
          <div className="flex flex-wrap gap-2">
            <input value={newGroupName} onChange={e=>setNewGroupName(e.target.value)} maxLength={100}
              placeholder="Ví dụ: Tổ bảo vệ an ninh trật tự" className="min-w-0 flex-1 rounded border p-2 text-sm"/>
            <button disabled={busy} onClick={createGroup} className="flex items-center gap-1 rounded bg-red-800 px-3 py-2 text-xs font-bold text-white"><Plus size={14}/> Thêm nhóm</button>
          </div>
        </section>
        <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="space-y-1">
            <h3 className="mb-2 text-xs font-bold uppercase text-slate-600">Danh mục nhóm</h3>
            {groups.map(g=><button key={g.id} onClick={()=>chooseGroup(g.id)}
              className={`block w-full rounded border p-2 text-left text-xs ${groupId===g.id?'border-red-600 bg-red-50 font-bold':'border-slate-200 hover:bg-slate-50'}`}>
              {g.name} {!g.is_public ? '(Ẩn)' : ''} {CORE_GROUP_IDS.has(g.id)?'• Hệ thống':''}
            </button>)}
          </aside>
          <section className="min-w-0 space-y-3">
            {!groupId ? <p className="rounded border p-4 text-sm text-slate-500">Chọn một nhóm để xem cấu hình và phân công thành viên.</p> : <>
              <div className="space-y-2 rounded-lg border p-3">
                <h3 className="text-sm font-bold">Cài đặt nhóm {isCore && <span className="text-xs font-normal text-slate-500">(nhóm hệ thống – chỉ xem)</span>}</h3>
                <label className="block text-xs">Tên nhóm
                  <input disabled={isCore||busy} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded border p-2 text-sm"/></label>
                <label className="block text-xs">Thứ tự hiển thị
                  <input disabled={isCore||busy} type="number" value={sortOrder} onChange={e=>setSortOrder(Number(e.target.value))} className="mt-1 w-full rounded border p-2 text-sm"/></label>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label><input type="checkbox" disabled={isCore||busy} checked={isActive} onChange={e=>setIsActive(e.target.checked)}/> Hoạt động</label>
                  <label><input type="checkbox" disabled={isCore||busy} checked={isPublic} onChange={e=>setIsPublic(e.target.checked)}/> Công khai</label>
                </div>
                {!isCore && <button disabled={busy} onClick={saveGroup} className="flex items-center gap-1 rounded bg-red-800 px-3 py-2 text-xs font-bold text-white"><Save size={14}/> Lưu thông tin nhóm</button>}
              </div>
              <div className="space-y-2 rounded-lg border p-3">
                <h3 className="text-sm font-bold">Phân công thành viên ({selectedIds.length})</h3>
                {isCore ? <p className="text-xs text-slate-500">Nhóm hệ thống giữ nguyên phân công hiện tại. Phân công nhóm mới được chỉnh ở đây.</p> : <>
                <input placeholder="Tìm tên hoặc khu phố..." value={contactSearch} onChange={e=>setContactSearch(e.target.value)} className="w-full rounded border p-2 text-sm"/>
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {filteredContacts.map(p=>{
                    const id=String(p.id),checked=selectedIds.includes(id);
                    return <div key={id} className="rounded border p-2 text-xs">
                      <label className="flex items-center gap-2 font-semibold">
                        <input disabled={busy} type="checkbox" checked={checked}
                          onChange={e=>setSelectedIds(old=>e.target.checked?[...old,id]:old.filter(x=>x!==id))}/>
                        <span>{p.hoTen} • {p.khuPho || 'Cơ quan'}</span>
                      </label>
                      {checked && <div className="mt-2 grid grid-cols-[1fr_75px] gap-2">
                        <input placeholder="Chức danh hiển thị (tùy chọn)" value={labels[id] || ''}
                          onChange={e=>setLabels(old=>({...old,[id]:e.target.value}))}
                          className="min-w-0 rounded border p-1.5 text-xs"/>
                        <input type="number" title="Ưu tiên sắp xếp" value={ranks[id] ?? 100}
                          onChange={e=>setRanks(old=>({...old,[id]:Number(e.target.value)}))}
                          className="w-full rounded border p-1.5 text-xs"/>
                      </div>}
                    </div>;
                  })}
                </div>
                <button disabled={busy} onClick={saveMembers} className="flex items-center gap-1 rounded bg-red-800 px-3 py-2 text-xs font-bold text-white"><Save size={14}/> Lưu phân công</button>
                </>}
              </div>
            </>}
          </section>
        </div>
      </div>}
    </div>
  </div>;
};

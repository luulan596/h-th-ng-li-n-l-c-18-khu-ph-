import React, {useEffect,useState} from 'react';
import {ArrowUp,ArrowDown} from 'lucide-react';
import {GroupExcelTools} from './GroupExcelTools';
import {getSupabase} from '../services/supabaseClient';

type Person = {
 id:string;group_id:string;ho_ten:string;khu_pho:string;chuc_danh:string;
 so_dien_thoai:string;dia_chi:string;sort_rank:number;is_public:boolean;
};
const empty={ho_ten:'',khu_pho:'Khu phố 1',chuc_danh:'Thành viên',so_dien_thoai:'',dia_chi:'',sort_rank:0,is_public:true};
const khuPhoOrder=(kp:string)=>Number(kp.match(/[0-9]+/)?.[0]||9999);
const comparePeople=(a:Person,b:Person)=>khuPhoOrder(a.khu_pho)-khuPhoOrder(b.khu_pho)||a.khu_pho.localeCompare(b.khu_pho,'vi')||a.sort_rank-b.sort_rank||a.id.localeCompare(b.id);

export const IndependentGroupEditor:React.FC<{groupId:string;groupName:string;onSaved:()=>void|Promise<void>}>=({groupId,groupName,onSaved})=>{
 const db=getSupabase();
 const [items,setItems]=useState<Person[]>([]);
 const [draft,setDraft]=useState({...empty});
 const [editing,setEditing]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const reload=async()=>{
   if(!db)return;
   // Tải nhiều trang, không giới hạn số Tổ trưởng, Tổ phó, Tổ viên.
   const all:Person[]=[];
   const pageSize=500;
   for(let offset=0;;offset+=pageSize){
     const {data,error}=await db.from('contact_group_people')
       .select('id,group_id,ho_ten,khu_pho,chuc_danh,so_dien_thoai,dia_chi,sort_rank,is_public')
       .eq('group_id',groupId).order('created_at').order('id')
       .range(offset,offset+pageSize-1);
     if(error)throw error;
     all.push(...((data||[]) as Person[]));
     if((data||[]).length<pageSize)break;
   }
   setItems(all.sort(comparePeople));
 };
 useEffect(()=>{setDraft({...empty});setEditing(null);setNotice('');reload().catch(e=>setNotice(e.message));},[groupId]);
 const save=async()=>{
   if(!db||busy)return;
   const name=draft.ho_ten.trim(),role=draft.chuc_danh.trim();
   if(name.length<2||name.length>120)return setNotice('Họ tên phải có từ 2 đến 120 ký tự.');
   if(!role)return setNotice('Vui lòng nhập chức danh.');
   const phone=draft.so_dien_thoai.replace(/\s/g,'');
   if(phone && !/^(0\d{9,10})$/.test(phone))return setNotice('Số điện thoại không đúng định dạng (bắt đầu bằng 0, gồm 10–11 chữ số).');
   // Không chặn những người trùng tên: một khu phố có thể có nhiều người cùng họ tên/chức danh.
   // Tự gán thứ tự sau người cuối cùng của khu phố; không bắt nhập số 100.
   const nextRank=editing ? draft.sort_rank : items.filter(x=>x.khu_pho===draft.khu_pho).reduce((max,x)=>Math.max(max,x.sort_rank),0)+10;
   const payload={...draft,sort_rank:nextRank,group_id:groupId,ho_ten:name,chuc_danh:role,so_dien_thoai:phone};
   setBusy(true);setNotice('');
   try{
     const result=editing ? await db.from('contact_group_people').update(payload).eq('id',editing).eq('group_id',groupId)
       : await db.from('contact_group_people').insert(payload);
     if(result.error)throw result.error;
     await reload();
     setDraft({...empty});setEditing(null);await onSaved();
     setNotice(editing?'Đã cập nhật thông tin thành viên.':'Đã thêm thành viên mới vào danh sách độc lập.');
   }catch(e){setNotice(e instanceof Error?e.message:'Không thể lưu thành viên');}
   finally{setBusy(false);}
 };
 const remove=async(id:string)=>{
   if(!db||busy||!window.confirm('Xóa liên hệ thử nghiệm này khỏi danh sách nhóm?'))return;
   setBusy(true);setNotice('');
   try{
     const {error}=await db.from('contact_group_people').delete().eq('id',id).eq('group_id',groupId);
     if(error)throw error;
     await reload();await onSaved();
     if(editing===id){setEditing(null);setDraft({...empty});}
     setNotice('Đã xóa liên hệ khỏi danh sách độc lập.');
   }catch(e){setNotice(e instanceof Error?e.message:'Không thể xóa thành viên');}
   finally{setBusy(false);}
 };
 const movePerson=async(p:Person,direction:-1|1)=>{
   if(!db||busy)return;
   setBusy(true);setNotice('');
   try{
     const {data,error}=await db.rpc('move_custom_group_person',{
       p_group_id:groupId,p_person_id:p.id,p_direction:direction
     });
     if(error)throw error;
     if(data!==true)throw new Error('Không thể di chuyển ở vị trí đầu hoặc cuối của khu phố.');
     await reload();await onSaved();
     setNotice('Đã lưu thứ tự hiển thị trong '+p.khu_pho+'.');
   }catch(e){setNotice(e instanceof Error?e.message:'Không thể đổi thứ tự');}
   finally{setBusy(false);}
 };
 const edit=(p:Person)=>{
   setEditing(p.id);
   setDraft({ho_ten:p.ho_ten,khu_pho:p.khu_pho,chuc_danh:p.chuc_danh,so_dien_thoai:p.so_dien_thoai,
     dia_chi:p.dia_chi,sort_rank:p.sort_rank,is_public:p.is_public});
   setNotice('Đang chỉnh sửa thành viên đã chọn.');
 };
 return <div className="space-y-3 rounded-lg border border-red-100 p-3">
   <h3 className="text-sm font-bold text-red-900">Danh sách nhân sự riêng: {groupName} ({items.length})</h3>
   <p className="text-xs text-slate-600">Thêm người mới trực tiếp; không cần chọn từ 192 liên hệ sẵn có. Chỉ thử nghiệm trong Supabase Staging.</p>
   {notice&&<p role="status" className="rounded bg-amber-50 p-2 text-xs text-amber-900">{notice}</p>}
   <div className="grid gap-2 sm:grid-cols-2">
     <label className="text-xs">Họ và tên *
       <input value={draft.ho_ten} onChange={e=>setDraft(v=>({...v,ho_ten:e.target.value}))}
         placeholder="Nhập họ và tên" maxLength={120} className="mt-1 w-full rounded border p-2 text-sm"/></label>
     <label className="text-xs">Khu phố
       <select value={draft.khu_pho} onChange={e=>setDraft(v=>({...v,khu_pho:e.target.value}))} className="mt-1 w-full rounded border p-2 text-sm">
         {Array.from({length:18},(_,i)=><option key={i} value={`Khu phố ${i+1}`}>{`Khu phố ${i+1}`}</option>)}
         <option value="Cơ quan">Cơ quan</option>
       </select></label>
     <label className="text-xs">Chức danh *
       <input value={draft.chuc_danh} onChange={e=>setDraft(v=>({...v,chuc_danh:e.target.value}))}
         placeholder="Tổ trưởng hoặc Tổ viên" className="mt-1 w-full rounded border p-2 text-sm"/></label>
     <label className="text-xs">Số điện thoại công khai
       <input type="tel" value={draft.so_dien_thoai} onChange={e=>setDraft(v=>({...v,so_dien_thoai:e.target.value}))}
         placeholder="Chỉ nhập số được phép công khai" className="mt-1 w-full rounded border p-2 text-sm"/></label>
     <label className="text-xs sm:col-span-2">Địa chỉ / ghi chú địa điểm (không bắt buộc)
       <input value={draft.dia_chi} onChange={e=>setDraft(v=>({...v,dia_chi:e.target.value}))}
         className="mt-1 w-full rounded border p-2 text-sm"/></label>
     <p className="rounded bg-slate-50 p-2 text-xs text-slate-600">
       Thứ tự được xếp tự động theo khu phố. Sau khi thêm, sử dụng nút Lên / Xuống để sắp xếp.
       Không giới hạn số người cùng chức danh trong một khu phố.
     </p>
     <label className="flex items-end gap-2 pb-2 text-xs">
       <input type="checkbox" checked={draft.is_public} onChange={e=>setDraft(v=>({...v,is_public:e.target.checked}))}/> Công khai trong danh bạ
     </label>
   </div>
   <div className="flex flex-wrap gap-2">
     <button type="button" disabled={busy} onClick={save} className="rounded bg-red-800 px-3 py-2 text-xs font-bold text-white">
       {editing?'Lưu thay đổi':'Thêm thành viên mới'}
     </button>
     {editing&&<button type="button" onClick={()=>{setEditing(null);setDraft({...empty});setNotice('');}}
       className="rounded border px-3 py-2 text-xs">Hủy chỉnh sửa</button>}
   </div>
   <GroupExcelTools groupId={groupId} groupName={groupName} existing={items} onImported={async()=>{await reload();await onSaved();}}/>
   <h4 className="text-xs font-bold uppercase text-slate-700">Danh sách đã nhập</h4>
   <div className="max-h-64 space-y-2 overflow-auto">
     {items.length===0?<p className="text-xs italic text-slate-500">Chưa có thành viên. Hãy sử dụng biểu mẫu ở trên.</p>:items.map((p,index)=>{
       const sameArea=items.filter(x=>x.khu_pho===p.khu_pho);
       const pos=sameArea.findIndex(x=>x.id===p.id);
       const first=index===0||items[index-1].khu_pho!==p.khu_pho;
       return <React.Fragment key={p.id}>
       {first&&<div className="rounded bg-red-50 px-2 py-1 text-xs font-bold text-red-900">
         {p.khu_pho} ({sameArea.length} người)
       </div>}
       <div className="flex items-center justify-between gap-2 rounded border p-2">
         <div className="min-w-0 text-xs"><strong>{p.ho_ten}</strong> • {p.khu_pho}
           <div className="text-red-900">{p.chuc_danh}{!p.is_public?' • Ẩn khỏi danh bạ':''}</div>
         </div>
         <div className="flex shrink-0 gap-1">
           <button type="button" aria-label={'Đưa '+p.ho_ten+' lên'} title="Đưa lên" disabled={busy||pos===0}
             onClick={()=>movePerson(p,-1)} className="rounded border px-2 py-1 text-xs disabled:opacity-30"><ArrowUp size={14}/></button>
           <button type="button" aria-label={'Đưa '+p.ho_ten+' xuống'} title="Đưa xuống" disabled={busy||pos===sameArea.length-1}
             onClick={()=>movePerson(p,1)} className="rounded border px-2 py-1 text-xs disabled:opacity-30"><ArrowDown size={14}/></button>
           <button type="button" disabled={busy} onClick={()=>edit(p)} className="rounded border px-2 py-1 text-xs">Sửa</button>
           <button type="button" disabled={busy} onClick={()=>remove(p.id)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-800">Xóa</button>
         </div>
       </div></React.Fragment>;
     })}
   </div>
 </div>;
};

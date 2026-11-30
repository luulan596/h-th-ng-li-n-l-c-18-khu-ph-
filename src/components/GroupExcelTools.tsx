import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { getSupabase } from '../services/supabaseClient';

type Existing = { ho_ten: string; khu_pho: string; chuc_danh: string; so_dien_thoai: string; dia_chi: string; sort_rank: number };
type Field = 'ho_ten' | 'khu_pho' | 'chuc_danh' | 'so_dien_thoai' | 'dia_chi';
type ColumnMap = Record<Field, string>;
type Preview = {
  index: number; ho_ten: string; khu_pho: string; chuc_danh: string;
  so_dien_thoai: string; dia_chi: string;
  valid: boolean; duplicate: boolean; reason: string; checked: boolean;
};
const fields: {key: Field; label:string; aliases:string[]}[] = [
  {key:'ho_ten',label:'Họ và tên *',aliases:['ho ten','ho va ten','ten','hoten','full name','name']},
  {key:'khu_pho',label:'Khu phố *',aliases:['khu pho','kp','khu vuc','dia ban','neighborhood']},
  {key:'chuc_danh',label:'Chức danh *',aliases:['chuc danh','chuc vu','vai tro','nhiem vu','position','role']},
  {key:'so_dien_thoai',label:'Số điện thoại',aliases:['so dien thoai','dien thoai','sdt','phone','mobile']},
  {key:'dia_chi',label:'Địa chỉ',aliases:['dia chi','noi o','address']},
];
const normalize = (s:unknown) => String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const cleanPhone = (s:unknown) => {
  const v=String(s??'').trim().replace(/[\s.-]/g,'');
  if(!v)return '';
  if(v.startsWith('+84'))return '0'+v.slice(3);
  if(v.startsWith('84')&&v.length===11)return '0'+v.slice(2);
  return v;
};
const cleanKp = (s:unknown):string|null => {
  const raw=String(s??'').trim();
  if(normalize(raw)==='co quan')return 'Cơ quan';
  const digits=raw.match(/\d+/);
  if(!digits)return null;
  const number=Number(digits[0]);
  return number>=1&&number<=18 ? 'Khu phố '+number : null;
};
const duplicateKey=(p:{ho_ten:string;khu_pho:string;so_dien_thoai:string})=>
  normalize(p.ho_ten)+'|'+normalize(p.khu_pho)+'|'+cleanPhone(p.so_dien_thoai);
const validPhone=(s:string)=>!s||/^0\d{9,10}$/.test(s);
const filenameSafe=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-]+/gi,'-').slice(0,50);
const sampleRows=[
  {'Họ và tên':'Nguyễn Văn A','Khu phố':'Khu phố 1','Chức danh':'Tổ trưởng','Số điện thoại':'','Địa chỉ':''},
  {'Họ và tên':'Trần Thị B','Khu phố':'Khu phố 1','Chức danh':'Tổ phó','Số điện thoại':'','Địa chỉ':''},
  {'Họ và tên':'Lê Văn C','Khu phố':'Khu phố 2','Chức danh':'Tổ viên','Số điện thoại':'','Địa chỉ':''},
];
const downloadWorkbook=(rows:Record<string,unknown>[],filename:string) => {
  const wb=XLSX.utils.book_new();
  const ws=XLSX.utils.json_to_sheet(rows);
  ws['!cols']=[{wch:30},{wch:18},{wch:24},{wch:19},{wch:40}];
  XLSX.utils.book_append_sheet(wb,ws,'Danh sach');
  XLSX.writeFile(wb,filename);
};
export const GroupExcelTools:React.FC<{
  groupId:string;groupName:string;existing:Existing[];onImported:()=>Promise<void>|void;
}>=({groupId,groupName,existing,onImported})=>{
  const db=getSupabase();
  const [matrix,setMatrix]=useState<string[][]>([]);
  const [headers,setHeaders]=useState<string[]>([]);
  const [mapping,setMapping]=useState<ColumnMap>({ho_ten:'',khu_pho:'',chuc_danh:'',so_dien_thoai:'',dia_chi:''});
  const [fileName,setFileName]=useState('');
  const [checked,setChecked]=useState<Record<number,boolean>>({});
  const [page,setPage]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [progress,setProgress]=useState('');
  const [processed,setProcessed]=useState<number[]>([]);
  useEffect(()=>{
    setMatrix([]);setHeaders([]);
    setMapping({ho_ten:'',khu_pho:'',chuc_danh:'',so_dien_thoai:'',dia_chi:''});
    setChecked({});setPage(0);setMessage('');setProcessed([]);setProgress('');
  },[groupId]);
  const readFile=async(file?:File)=>{
    if(!file)return;
    setMessage('');setProgress('');setProcessed([]);
    if(!/\.(xlsx|xls|csv)$/i.test(file.name))return setMessage('Chỉ hỗ trợ XLSX, XLS hoặc CSV.');
    if(file.size>15*1024*1024)return setMessage('Tệp lớn hơn 15 MB. Hãy chia thành nhiều tệp để tải an toàn.');
    try{
      const buf=await file.arrayBuffer();
      const wb=XLSX.read(buf,{type:'array',raw:false,cellText:true,cellDates:false});
      if(!wb.SheetNames.length)throw Error('Excel không có trang tính.');
      const ws=wb.Sheets[wb.SheetNames[0]];
      const data=XLSX.utils.sheet_to_json<(string|number)[]>(ws,{header:1,defval:'',raw:false,blankrows:false});
      if(data.length<2)throw Error('Không có dòng dữ liệu trong trang tính đầu tiên.');
      const names=(data[0]||[]).map(x=>String(x??'').trim());
      const rows=data.slice(1).map(r=>names.map((_,i)=>String(r?.[i]??'').trim()))
        .filter(row=>row.some(cell=>cell));
      if(!rows.length)throw Error('Tệp Excel chưa có danh sách.');
      // Giới hạn theo mỗi tệp vì hiệu năng trình duyệt, KHÔNG giới hạn nhân sự/khu phố/nhóm.
      if(rows.length>5000)throw Error('Tệp có hơn 5.000 dòng. Hãy chia thành nhiều file để nhập tiếp; không giới hạn tổng nhân sự.');
      const detected={} as ColumnMap;
      for(const f of fields){
        detected[f.key]=names.find(n=>f.aliases.includes(normalize(n))) || '';
      }
      setHeaders(names);setMatrix(rows);setMapping(detected);setFileName(file.name);
      setChecked({});setPage(0);
      setMessage('Đã đọc '+rows.length+' dòng từ '+file.name+'. Kiểm tra ghép cột và dữ liệu trước khi lưu.');
    }catch(e){setMessage(e instanceof Error?e.message:'Không đọc được file Excel.');}
  };
  const preview=useMemo<Preview[]>(()=>{
    const idx=Object.fromEntries(fields.map(f=>[f.key,headers.indexOf(mapping[f.key])])) as Record<Field,number>;
    const previous=new Set(existing.map(duplicateKey));
    const seen=new Set<string>();
    return matrix.map((row,i)=>{
      const field=(key:Field)=>idx[key]>=0 ? String(row[idx[key]]||'').trim() : '';
      const name=field('ho_ten'), role=field('chuc_danh');
      const kp=cleanKp(field('khu_pho')),phone=cleanPhone(field('so_dien_thoai'));
      const p={index:i+2,ho_ten:name,khu_pho:kp||field('khu_pho'),chuc_danh:role,
        so_dien_thoai:phone,dia_chi:field('dia_chi'),valid:true,duplicate:false,reason:'',checked:true};
      if(!name||name.length<2||name.length>120)p.reason='Họ tên không hợp lệ';
      else if(!kp)p.reason='Khu phố không hợp lệ (chỉ 1–18 hoặc Cơ quan)';
      else if(!role)p.reason='Thiếu chức danh';
      else if(!validPhone(phone))p.reason='Số điện thoại không hợp lệ';
      if(p.reason)p.valid=false;
      const key=duplicateKey(p);
      if(previous.has(key)||seen.has(key)){
        p.duplicate=true;p.reason=p.reason||'Có thể trùng tên + khu phố + điện thoại';
      }
      seen.add(key);
      return p;
    });
  },[matrix,headers,mapping,existing]);
  const candidates=preview.filter(p=>p.valid&&!p.duplicate&&!processed.includes(p.index));
  // Trùng được cảnh báo và mặc định KHÔNG chọn; quản trị có thể chọn thủ công sau đối chiếu.
  const selected=preview.filter(p=>p.valid&&!processed.includes(p.index)&&(checked[p.index]??!p.duplicate));
  const errorCount=preview.filter(p=>!p.valid).length;
  const dupCount=preview.filter(p=>p.duplicate).length;
  const pageSize=30;
  const displayed=preview.slice(page*pageSize,(page+1)*pageSize);
  const allFieldsMapped=Boolean(mapping.ho_ten&&mapping.khu_pho&&mapping.chuc_danh);
  const exportRows=existing.map(p=>({
    'Họ và tên':p.ho_ten,'Khu phố':p.khu_pho,'Chức danh':p.chuc_danh,
    'Số điện thoại':p.so_dien_thoai,'Địa chỉ':p.dia_chi
  }));
  const save=async()=>{
    if(!db||busy||!allFieldsMapped)return;
    const user=await db.auth.getUser();
    if(user.error||!user.data.user?.app_metadata?.contact_catalog_admin)
      return setMessage('Phiên đăng nhập không có quyền quản trị. Vui lòng đăng nhập lại.');
    if(!selected.length)return setMessage('Không có dòng hợp lệ được chọn.');
    const acceptedDuplicates=selected.filter(p=>p.duplicate).length;
    if(!window.confirm('Xác nhận THÊM '+selected.length+' liên hệ mới vào nhóm '+groupName+
      ' trên Supabase Staging?'+(acceptedDuplicates?' Có '+acceptedDuplicates+' dòng nghi trùng đã được bạn chủ động chọn.':'')+
      ' Không sửa/xóa hồ sơ hiện có.'))return;
    setBusy(true);setMessage('');setProgress('');
    const done:number[]=[];
    const rankByKp:Record<string,number>={};
    for(const person of existing){
      const kp=person.khu_pho;
      rankByKp[kp]=Math.max(rankByKp[kp]||0,Number(person.sort_rank||0));
    }
    try{
      // Batch insert only. A failed batch does not overwrite any row; stop and report partial results.
      for(let start=0;start<selected.length;start+=100){
        const batch=selected.slice(start,start+100);
        const rows=batch.map(p=>{
          const nextRank=(rankByKp[p.khu_pho]??0)+10;
          rankByKp[p.khu_pho]=nextRank;
          return {group_id:groupId,ho_ten:p.ho_ten,khu_pho:p.khu_pho,
            chuc_danh:p.chuc_danh,so_dien_thoai:p.so_dien_thoai,
            dia_chi:p.dia_chi,is_public:true,sort_rank:nextRank};
        });
        const {error}=await db.from('contact_group_people').insert(rows);
        if(error)throw error;
        done.push(...batch.map(p=>p.index));
        setProgress('Đã lưu '+done.length+'/'+selected.length+' dòng...');
      }
      setProcessed(old=>[...old,...done]);
      await onImported();
      setMessage('Đã nhập thành công '+done.length+' liên hệ. Danh sách cũ không bị ghi đè.');
    }catch(e){
      setProcessed(old=>[...old,...done]);
      await onImported();
      setMessage('Nhập dừng sau '+done.length+' dòng đã lưu. '+
        (e instanceof Error?e.message:'Lỗi không xác định')+
        '. Kiểm tra lại danh sách trước khi nhập phần còn lại.');
    }finally{setBusy(false);setProgress('');}
  };
  return <section className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
    <h4 className="flex items-center gap-2 text-sm font-bold text-red-900"><FileSpreadsheet size={17}/> Nhập / xuất Excel danh sách nhóm</h4>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded border bg-white px-3 py-2 text-xs" onClick={()=>
        downloadWorkbook(sampleRows,'Mau_nhap_danh_sach_nhom.xlsx')}>
        <Download size={14} className="mr-1 inline"/> Tải Excel mẫu
      </button>
      <button type="button" className="rounded border bg-white px-3 py-2 text-xs" onClick={()=>
        downloadWorkbook(exportRows,'Danh_sach_'+filenameSafe(groupName)+'.xlsx')}>
        <Download size={14} className="mr-1 inline"/> Xuất danh sách nhóm ({existing.length})
      </button>
    </div>
    <label className="block text-xs font-semibold">
      <Upload size={14} className="mr-1 inline"/> Chọn file Excel hoặc CSV
      <input type="file" accept=".xlsx,.xls,.csv" disabled={busy}
        onChange={e=>{readFile(e.target.files?.[0]);e.target.value='';}}
        className="mt-1 block w-full rounded border bg-white p-2 text-xs"/>
    </label>
    {Boolean(fileName)&&<div className="space-y-2 rounded border bg-white p-2">
      <p className="text-xs font-semibold">Ghép cột từ file {fileName}</p>
      <div className="grid grid-cols-2 gap-2">
        {fields.map(f=><label key={f.key} className="text-xs">{f.label}
          <select className="mt-1 w-full min-w-0 rounded border p-1.5" value={mapping[f.key]}
            onChange={e=>{setMapping(old=>({...old,[f.key]:e.target.value}));setChecked({});setProcessed([]);setPage(0);}}>
            <option value="">-- Chưa chọn --</option>
            {headers.map((h,i)=><option key={i} value={h}>{h}</option>)}
          </select>
        </label>)}
      </div>
      {!allFieldsMapped&&<p className="text-xs text-red-700">Cần ghép đủ 3 cột bắt buộc: Họ tên, Khu phố, Chức danh.</p>}
    </div>}
    {preview.length>0&&<div className="space-y-2 rounded border bg-white p-2">
      <p className="text-xs font-semibold">Xem trước: {preview.length} dòng · Hợp lệ chưa nhập: {candidates.length} · Trùng nghi vấn: {dupCount} · Lỗi: {errorCount}</p>
      <p className="text-xs text-slate-600">Dòng sai định dạng không được nhập. Dòng nghi trùng mặc định bỏ chọn; có thể tự tích lại sau khi đối chiếu. Không cập nhật hoặc xóa hồ sơ đang có.</p>
      <div className="flex flex-wrap gap-2">
        <button className="rounded border px-2 py-1 text-xs" type="button"
          onClick={()=>setChecked(Object.fromEntries(candidates.map(p=>[p.index,true])))}>Chọn tất cả dòng hợp lệ</button>
        <button className="rounded border px-2 py-1 text-xs" type="button"
          onClick={()=>setChecked(Object.fromEntries(candidates.map(p=>[p.index,false])))}>Bỏ chọn tất cả</button>
      </div>
      <div className="max-h-72 overflow-auto">
        <table className="w-full min-w-[570px] text-left text-xs">
          <thead><tr className="bg-slate-100"><th className="p-1">Chọn</th><th>Dòng</th><th>Họ tên</th><th>Khu phố</th><th>Chức danh</th><th>Điện thoại</th><th>Trạng thái</th></tr></thead>
          <tbody>{displayed.map(p=><tr key={p.index} className="border-b">
            <td><input type="checkbox" checked={p.valid&&!processed.includes(p.index)&&(checked[p.index]??!p.duplicate)}
              disabled={!p.valid||processed.includes(p.index)||busy}
              onChange={e=>setChecked(old=>({...old,[p.index]:e.target.checked}))}/></td>
            <td>{p.index}</td><td>{p.ho_ten}</td><td>{p.khu_pho}</td><td>{p.chuc_danh}</td>
            <td>{p.so_dien_thoai}</td><td className={p.reason?'text-red-700':'text-green-700'}>{processed.includes(p.index)?'Đã nhập':p.reason||'Hợp lệ'}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span>Trang {page+1}/{Math.ceil(preview.length/pageSize)}</span>
        <div className="flex gap-2">
          <button disabled={page===0} onClick={()=>setPage(p=>p-1)} className="rounded border px-2 py-1 disabled:opacity-40">Trước</button>
          <button disabled={(page+1)*pageSize>=preview.length} onClick={()=>setPage(p=>p+1)} className="rounded border px-2 py-1 disabled:opacity-40">Sau</button>
        </div>
      </div>
      <button type="button" disabled={busy||!allFieldsMapped||selected.length===0} onClick={save}
        className="rounded bg-red-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
        {busy?'Đang nhập...':'Xác nhận nhập '+selected.length+' liên hệ'}
      </button>
      {progress&&<p role="status" className="text-xs text-blue-800">{progress}</p>}
    </div>}
    {message&&<p role="status" className="rounded bg-amber-50 p-2 text-xs text-amber-900">{message}</p>}
    <p className="text-xs text-slate-500">Chỉ nhập vào nhóm đang chọn trên Staging. Số lượng người mỗi chức danh và khu phố không bị giới hạn cố định.</p>
  </section>;
};

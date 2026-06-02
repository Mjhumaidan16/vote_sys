import { useState } from 'react';
import { Button } from '../../components/button2';
import { Input } from '../../components/input2';
import { CheckCircle, Building2, Palette, Users, Upload, ArrowRight, ArrowLeft, Image, AlertCircle } from 'lucide-react';
import  ExcelJS from 'exceljs';

type SetupData = {
  orgName: string;
  adminUsername: string;
  adminPassword: string;
  logoUrl: string;
  themeColor: string;
  themeTextColor: string;
  reportBgUrl: string;
  minAge: number;
  candidateRule: 'by_position' | 'by_name';
   maxSelections: number;
  membershipRequired: boolean;
  allowIncomplete: boolean;
  positions: string[];
};

type VoterData = {
  name: string;
  cpr?: number;
  phone?: string;
  membership_status?: 'full' | 'incomplete';
 // date_of_birth?: string;
};

type Props = {
  onComplete: (orgId: string) => void;
};

const STEPS = [
  { id: 1, label: 'المنظمة', icon: Building2 },
  { id: 2, label: 'شكل الموقع', icon: Palette },
  { id: 3, label: 'قوانين التصويت', icon: Users },
  { id: 4, label: 'قوانين اضافيه', icon: Upload },
  { id: 5, label: 'انتهاء', icon: CheckCircle },
];

const API_BASE ='http://localhost:8080/api';

export function SetupWizard({ onComplete }: Props) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState<'logo' | 'report' | 'voters' | null>(null);
  const [error, setError] = useState('');
  const [voterUploadSuccess, setVoterUploadSuccess] = useState(false);
  const [voterCount, setVoterCount] = useState(0);
  const [positionInput, setPositionInput] = useState('');
  
  const [data, setData] = useState<SetupData>({
    orgName: '',
    adminUsername: 'admin',
    adminPassword: '',
    logoUrl: '',
    themeColor: '#1e40af',
    themeTextColor: '#ffffff',
    reportBgUrl: '',
    minAge: 18,
    candidateRule: 'by_position',
    maxSelections: 1,
    membershipRequired: false,
    allowIncomplete: true,
    positions: [],
  });

  const [voters, setVoters] = useState<VoterData[]>([]);

  const update = (patch: Partial<SetupData>) => setData(d => ({ ...d, ...patch }));

  const addPosition = () => {
    if (positionInput.trim() && !data.positions.includes(positionInput.trim())) {
      update({ positions: [...data.positions, positionInput.trim()] });
      setPositionInput('');
    }
  };

  const removePosition = (position: string) => {
    update({ positions: data.positions.filter(p => p !== position) });
  };

  const handleImageUpload = async (file: File, type: 'logo' | 'report') => {
    setUploadLoading(type);
    setError('');
    try {
      // For now, we'll use a data URL for local storage
      // In production, upload to cloud storage (S3, GCS, etc.)
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        if (type === 'logo') {
          update({ logoUrl: dataUrl });
        } else {
          update({ reportBgUrl: dataUrl });
        }
        setUploadLoading(null);
      };
      reader.readAsDataURL(file);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'فشل رفع الصورة');
      setUploadLoading(null);
    }
  };

  const handleVoterFileUpload = async (file: File) => {
    setUploadLoading('voters');
    setError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.worksheets[0];

      const parsedVoters: VoterData[] = [];
worksheet.eachRow((row, rowNumber) => {
  if (rowNumber === 1) return; // skip header

  // Read all available cells
  const cpr          = row.getCell(1).value;
  const name         = row.getCell(2).value;
  const col3         = String(row.getCell(3).value || '').trim();
  const col4         = String(row.getCell(4).value || '').trim();

  // ✅ Auto-detect: if col3 looks like membership (Arabic), there's no phone column
  const membershipKeywords = ['عضوية كاملة', 'عضوية ناقصة', 'full', 'incomplete'];
  const col3IsMembership = membershipKeywords.some(k => col3.includes(k));

  const phone      = col3IsMembership ? '' : col3;
  const membership = col3IsMembership ? col3 : col4;

  parsedVoters.push({
    cpr: Number(cpr || 0),
    name: String(name || '').trim(),
    phone,
    membership_status: membership === 'عضوية ناقصة' || membership === 'incomplete'
      ? 'incomplete'
      : 'full',
  });
});

    const validVoters = parsedVoters.filter(v => v.name);

    if (validVoters.length === 0) {
      throw new Error('لا يوجد ناخبون صالحون في الملف');
    }

      setVoters(parsedVoters);
      setVoterCount(parsedVoters.length);
      setVoterUploadSuccess(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'فشل قراءة ملف الناخبين');
    } finally {
      setUploadLoading(null);
    }
  };

  const handleNext = () => {
    setError('');
    
    if (step === 1) {
      if (!data.orgName.trim()) return setError('اسم المنظمة مطلوب');
      if (!data.adminUsername.trim()) return setError('اسم المستخدم مطلوب');
      if (data.adminPassword.length < 6) return setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
    }
    
    if (step === 3 && data.candidateRule === 'by_position') {
      if (data.positions.length === 0) return setError('يجب إضافة منصب واحد على الأقل');
    }
    
    if (step < 5) setStep(s => s + 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      // 1. Create organization via FastAPI
      const orgPayload = {
        name: data.orgName,
        positions: data.positions,
        logo_url: data.logoUrl,
        theme_color: data.themeColor,
        theme_text_color: data.themeTextColor,
        report_bg_url: data.reportBgUrl,
        admin_username: data.adminUsername,
        admin_password: data.adminPassword,
        min_age: data.minAge,
        candidate_rule: data.candidateRule,
        max_selections: data.candidateRule === 'by_name' ? data.maxSelections : null,
        membership_required: data.membershipRequired,
        allow_incomplete_membership: data.allowIncomplete,
      };

      const orgResponse = await fetch(`${API_BASE}/organizations/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orgPayload),
      });

      if (!orgResponse.ok) {
        const errorData = await orgResponse.json();
        throw new Error(errorData.detail || 'فشل إنشاء المنظمة');
      }

      const org = await orgResponse.json();
      const orgId = org.id || org._id;

      // 2. Upload voters if any were provided (optional step)
      if (voters.length > 0) {
        try {
        const voterPayload = {
         voters: voters.map(v => ({
         VoterId: String(v.cpr || ''),
         VoterName: v.name,

         MembershipType:
           v.membership_status === 'incomplete'
           ? 'عضوية ناقصة'
           : 'عضوية كاملة',

        phone: v.phone || '',
        address: '',
        Age: null,
        })),
        };
          const votersResponse = await fetch(`${API_BASE}/organizations/bulk-upload`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(voterPayload),
          });

          if (!votersResponse.ok) {
            const errorData = await votersResponse.json();
            console.warn('فشل رفع بعض الناخبين', errorData.detail);
            // Don't fail the whole setup if voters fail - it's optional
          }
        } catch (voterError) {
          console.warn('حدث خطأ أثناء رفع الناخبين:', voterError);
          // Continue anyway - voters can be added later
        }
      }

      setStep(5);
      setTimeout(() => onComplete(orgId), 1500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'فشل الإعداد');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
            <Building2 className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-bold text-white">إعداد المنظمة</h1>
          <p className="text-blue-200 mt-2">قم بإعداد نظام التصويت الخاص بك بخطوات بسيطة</p>
        </div>

        <div className="flex items-center justify-center gap-1 mb-8 overflow-x-auto pb-2">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center gap-1 flex-shrink-0">
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                step === s.id
                  ? 'bg-white text-blue-900'
                  : step > s.id
                  ? 'bg-blue-500 text-white'
                  : 'bg-white/10 text-white/50'
              }`}>
                <s.icon size={14} />
                <span className="hidden sm:inline">{s.label}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`w-6 h-px ${step > s.id ? 'bg-blue-400' : 'bg-white/20'}`} />
              )}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">بيانات المنظمة</h2>
                <p className="text-gray-500 text-sm mt-1">قم بإعداد معلومات المنظمة وبيانات المدير</p>
              </div>
              <Input
                label="اسم المنظمة"
                value={data.orgName}
                onChange={e => update({ orgName: e.target.value })}
                placeholder=""
              />
              <Input
                label="اسم مستخدم المدير"
                value={data.adminUsername}
                onChange={e => update({ adminUsername: e.target.value })}
                placeholder="admin"
              />
              <Input
                label="كلمة مرور المدير"
                type="password"
                value={data.adminPassword}
                onChange={e => update({ adminPassword: e.target.value })}
                placeholder="6 أحرف على الأقل"
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">الهوية البصرية والمظهر</h2>
                <p className="text-gray-500 text-sm mt-1">قم بتخصيص شكل نظام التصويت الخاص بك</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">شعار المنظمة</label>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="flex items-center justify-center w-full px-4 py-6 bg-gray-50 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                      <div className="text-center">
                        <Image size={24} className="mx-auto text-gray-400 mb-1" />
                        <span className="text-sm text-gray-600">اضغط لرفع الشعار</span>
                        <span className="text-xs text-gray-400">PNG, JPG, SVG (الحد الأقصى 2MB)</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={e => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'logo')}
                        className="hidden"
                        disabled={uploadLoading === 'logo'}
                      />
                    </label>
                  </div>
                  {data.logoUrl && (
                    <div className="h-12 w-12 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      <img src={data.logoUrl} alt="Logo" className="h-full w-full object-contain" />
                    </div>
                  )}
                </div>
                {uploadLoading === 'logo' && <p className="text-xs text-blue-600 mt-1">جاري معالجة الصورة...</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">اللون الأساسي</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={data.themeColor}
                      onChange={e => update({ themeColor: e.target.value })}
                      className="h-10 w-14 rounded-lg border border-gray-300 cursor-pointer"
                    />
                    <span className="text-sm font-mono text-gray-600">{data.themeColor}</span>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">اللون الثانوي</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={data.themeTextColor}
                      onChange={e => update({ themeTextColor: e.target.value })}
                      className="h-10 w-14 rounded-lg border border-gray-300 cursor-pointer"
                    />
                    <span className="text-sm font-mono text-gray-600">{data.themeTextColor}</span>
                  </div>
                </div>
              </div>

              <div
                className="h-12 rounded-lg flex items-center justify-center font-medium text-sm transition-colors"
                style={{ backgroundColor: data.themeColor, color: data.themeTextColor }}
              >
                Button Preview
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">صوره لخلفبة الملفات (Optional)</label>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="flex items-center justify-center w-full px-4 py-6 bg-gray-50 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                      <div className="text-center">
                        <Image size={24} className="mx-auto text-gray-400 mb-1" />
                        <span className="text-sm text-gray-600">اضغط لرفغ المستند</span>
                        <span className="text-xs text-gray-400">JPG, PNG (max 5MB)</span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={e => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'report')}
                        className="hidden"
                        disabled={uploadLoading === 'report'}
                      />
                    </label>
                  </div>
                </div>
                {uploadLoading === 'report' && <p className="text-xs text-blue-600 mt-1">جاري مغالجة البينات...</p>}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Voting Rules & Positions</h2>
                <p className="text-gray-500 text-sm mt-1">Configure eligibility and election positions</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Minimum Voting Age</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={data.minAge}
                    onChange={e => update({ minAge: parseInt(e.target.value) || 0 })}
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <span className="text-sm text-gray-600">years old (0 = no restriction)</span>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Candidate Selection Rule</label>
                <div className="space-y-3">
                  <label className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${data.candidateRule === 'by_position' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}>
                    <input
                      type="radio"
                      checked={data.candidateRule === 'by_position'}
                      onChange={() => update({ candidateRule: 'by_position' })}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-medium text-gray-900 text-sm">By Position</div>
                      <div className="text-gray-500 text-xs mt-0.5">Voters see candidates grouped by their position. They vote per position.</div>
                    </div>
                  </label>
                  <label className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${data.candidateRule === 'by_name' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}>
                    <input
                      type="radio"
                      checked={data.candidateRule === 'by_name'}
                      onChange={() => update({ candidateRule: 'by_name' })}
                      className="mt-0.5"
                    />
                                       <div>
                      <div className="font-medium text-gray-900 text-sm">By Name</div>
                      <div className="text-gray-500 text-xs mt-0.5">Voters see all candidates listed by name regardless of position.</div>
                    </div>
                  </label>
                </div>
              </div>
 
              {data.candidateRule === 'by_name' && (
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">
                    Maximum Candidates a Voter Can Select
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={1}
                      value={data.maxSelections}
                      onChange={e => update({ maxSelections: parseInt(e.target.value) || 1 })}
                      className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <span className="text-sm text-gray-600">candidate(s) per voter</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    Voters will not be able to submit if they select more than this number.
                  </p>
                </div>
              )}


              {data.candidateRule === 'by_position' && (
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Election Positions</label>
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={positionInput}
                      onChange={e => setPositionInput(e.target.value)}
                      onKeyPress={e => e.key === 'Enter' && addPosition()}
                      placeholder="e.g., Chairman, Secretary"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <Button onClick={addPosition} variant="outline" size="sm">Add</Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.positions.map(pos => (
                      <div key={pos} className="flex items-center gap-2 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                        {pos}
                        <button
                          onClick={() => removePosition(pos)}
                          className="text-blue-600 hover:text-blue-800 font-bold"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.membershipRequired}
                    onChange={e => update({ membershipRequired: e.target.checked })}
                    className="rounded"
                  />
                  <div>
                    <div className="text-sm font-medium text-gray-900">Require Full Membership</div>
                    <div className="text-xs text-gray-500">Only full members can vote</div>
                  </div>
                </label>
                <label className="flex items-center gap-3 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.allowIncomplete}
                    onChange={e => update({ allowIncomplete: e.target.checked })}
                    disabled={data.membershipRequired}
                    className="rounded"
                  />
                  <div>
                    <div className={`text-sm font-medium ${data.membershipRequired ? 'text-gray-400' : 'text-gray-900'}`}>Allow Incomplete Members</div>
                    <div className="text-xs text-gray-500">Also allow members with incomplete status</div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Upload Voter Data (Optional)</h2>
                <p className="text-gray-500 text-sm mt-1">You can add voters now or later from the admin panel</p>
              </div>
<div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
  <h3 className="text-sm font-medium text-blue-900 mb-2">Excel File Format</h3>
  <p className="text-xs text-blue-700 mb-3">The first row must be a header row. Columns must be in this order:</p>
  <table className="w-full text-xs border-collapse">
    <thead>
      <tr className="bg-blue-100">
        <th className="text-left px-2 py-1.5 text-blue-900 font-semibold border border-blue-200">Column</th>
        <th className="text-left px-2 py-1.5 text-blue-900 font-semibold border border-blue-200">Field</th>
        <th className="text-left px-2 py-1.5 text-blue-900 font-semibold border border-blue-200">Required</th>
        <th className="text-left px-2 py-1.5 text-blue-900 font-semibold border border-blue-200">Notes</th>
      </tr>
    </thead>
    <tbody>
      <tr className="bg-white">
        <td className="px-2 py-1.5 border border-blue-200 font-mono font-bold text-blue-700">A</td>
        <td className="px-2 py-1.5 border border-blue-200 font-semibold">CPR</td>
        <td className="px-2 py-1.5 border border-blue-200 text-green-700 font-medium">Required</td>
        <td className="px-2 py-1.5 border border-blue-200 text-blue-700">9-digit national ID number</td>
      </tr>
      <tr className="bg-blue-50">
        <td className="px-2 py-1.5 border border-blue-200 font-mono font-bold text-blue-700">B</td>
        <td className="px-2 py-1.5 border border-blue-200 font-semibold">Full Name</td>
        <td className="px-2 py-1.5 border border-blue-200 text-green-700 font-medium">Required</td>
        <td className="px-2 py-1.5 border border-blue-200 text-blue-700">Voter's full name in Arabic</td>
      </tr>
      <tr className="bg-white">
        <td className="px-2 py-1.5 border border-blue-200 font-mono font-bold text-blue-700">C</td>
        <td className="px-2 py-1.5 border border-blue-200 font-semibold">Phone</td>
        <td className="px-2 py-1.5 border border-blue-200 text-gray-500">Optional</td>
        <td className="px-2 py-1.5 border border-blue-200 text-blue-700">Can be left empty or skipped entirely</td>
      </tr>
      <tr className="bg-blue-50">
        <td className="px-2 py-1.5 border border-blue-200 font-mono font-bold text-blue-700">D</td>
        <td className="px-2 py-1.5 border border-blue-200 font-semibold">Membership</td>
        <td className="px-2 py-1.5 border border-blue-200 text-gray-500">Optional</td>
        <td className="px-2 py-1.5 border border-blue-200 text-blue-700">عضوية كاملة / عضوية ناقصة — defaults to full if missing</td>
      </tr>
    </tbody>
  </table>
  <p className="text-xs text-blue-600 mt-3 flex items-center gap-1">
    <span>💡</span> If your file has no phone column, the membership column can be placed in column C and will be detected automatically.
  </p>
</div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Upload Voters File</label>
                <label className="flex items-center justify-center w-full px-4 py-8 bg-gray-50 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                  <div className="text-center">
                    <Upload size={32} className="mx-auto text-gray-400 mb-2" />
                    <span className="text-sm text-gray-600">Click to upload voters</span>
                    <span className="text-xs text-gray-400">Excel .xlsx, .xls or .csv file</span>
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={e => e.target.files?.[0] && handleVoterFileUpload(e.target.files[0])}
                    className="hidden"
                    disabled={uploadLoading === 'voters'}
                  />
                </label>
                {uploadLoading === 'voters' && <p className="text-xs text-blue-600 mt-2">Processing file...</p>}
              </div>

              {voterUploadSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
                  <CheckCircle className="text-emerald-600 flex-shrink-0 mt-0.5" size={20} />
                  <div>
                    <h3 className="text-sm font-medium text-emerald-900">تم رفع الملف</h3>
                    <p className="text-xs text-emerald-700 mt-1">{voterCount} voters ready to be registered</p>
                  </div>
                </div>
              )}

              {voters.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Voter Preview (First 10)</label>
                  <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50 sticky top-0 border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-2 text-left">cpr</th>
                          <th className="px-4 py-2 text-left">Name</th>
                          <th className="px-4 py-2 text-left">Membership</th>
                        </tr>
                      </thead>
                      <tbody>
                        {voters.slice(0, 10).map((voter, idx) => (
                          <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="px-4 py-2">{voter.cpr || '-'}</td>
                             <td className="px-4 py-2">{voter.name}</td>
                            <td className="px-4 py-2">{voter.membership_status || 'full'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {voters.length > 10 && (
                    <p className="text-xs text-gray-500 mt-2">
                      Showing 10 of {voters.length} voters
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertCircle size={16} className="text-amber-600 flex-shrink-0" />
                <p className="text-xs text-amber-700">This step is optional. You can add voters later from the admin panel.</p>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="text-center py-8 space-y-4">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-100 rounded-full">
                <CheckCircle className="text-emerald-600" size={40} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Setup Complete!</h2>
              <p className="text-gray-500">Your organization has been successfully configured. Redirecting to the admin dashboard...</p>
              <div className="flex justify-center">
                <div className="animate-spin h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full" />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {step < 5 && (
            <div className="flex justify-between mt-8 pt-6 border-t border-gray-100">
              {step > 1 ? (
                <Button variant="outline" onClick={() => setStep(s => s - 1)}>
                  <ArrowLeft size={16} /> Back
                </Button>
              ) : <div />}
              {step < 4 ? (
                <Button onClick={handleNext}>
                  Next <ArrowRight size={16} />
                </Button>
              ) : (
                <Button onClick={handleSubmit} loading={loading}>
                  <Upload size={16} /> Complete Setup
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
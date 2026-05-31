import { JSX, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/button";
import { Card, CardContent } from "../../components/card";
import { Check, Search } from "lucide-react";
import { votesAPI, candidatesAPI, orgApi } from "../../services/voter.api";
import { useVotingContext } from "../../context/VotingContext";

export interface CandidateData {
  _id: string;
  full_Name: string;
  image: string;
  positionName: string;
  positionStatus: "multiple" | "single";
}

const CandidateCard = ({
  candidate,
  isSelected,
  onClick,
  disabled,
}: {
  candidate: CandidateData;
  isSelected: boolean;
  onClick: () => void;
  disabled: boolean;
}) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative transition-all ${disabled ? "opacity-40 cursor-not-allowed" : "hover:shadow-lg"}`}
    >
      <Card
        className={`rounded-2xl border-2 transition-all w-full ${
          isSelected
            ? "border-green-400 bg-green-50"
            : disabled
            ? "border-[#e0e0e0] bg-gray-100"
            : "border-[#e0e0e0] bg-[#fef9ee] hover:border-[#d7b08e]"
        }`}
      >
        <CardContent className="flex flex-col items-center py-6 px-4">
          <div className="relative mb-4">
            <img
              src={candidate.image}
              alt={candidate.full_Name}
              className={`w-32 h-32 rounded-full object-cover transition-all ${
                isSelected ? "border-4 border-green-500" : "border-2 border-gray-300"
              }`}
            />
            {isSelected && (
              <div className="absolute -bottom-2 right-1 rounded-full p-2 bg-green-500 border-2 border-white shadow-sm">
                <Check className="w-4 h-4 text-white" />
              </div>
            )}
          </div>

          <h3 className="[font-family:'Public_Sans',Helvetica] font-bold text-[#1a1a1a] text-lg text-center [direction:rtl] mb-2">
            {candidate.full_Name}
          </h3>

          {isSelected && (
            <span className="text-xs font-semibold text-green-600 mt-3 bg-green-100 px-3 py-1 rounded-full">
              تم الاختيار ✓
            </span>
          )}
        </CardContent>
      </Card>
    </button>
  );
};

export const VoteByName = (): JSX.Element => {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<CandidateData[]>([]);
  const [selectedCandidates, setSelectedCandidates] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [maxSelections, setMaxSelections] = useState<number | null>(null);
  const voterId = localStorage.getItem('voter_id') || '';
  const { votes, setVote, reset } = useVotingContext();

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch candidates and org settings in parallel
        const [data, orgSettings] = await Promise.all([
          candidatesAPI.getActivePositions(),
          orgApi.getElectionMode(),
        ]);

        setCandidates(data as unknown as CandidateData[]);
        setMaxSelections(orgSettings.max_selections ?? null);

        // Restore previously selected candidates from context
        const initial = new Set<string>();
        Object.values(votes).forEach((c: any) => {
          initial.add(c._id);
        });
        setSelectedCandidates(initial);

      } catch (err: any) {
        setError(err.message || "خطأ غير معروف");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleCandidateSelect = (candidate: CandidateData) => {
    const newSelected = new Set(selectedCandidates);

    if (newSelected.has(candidate._id)) {
      // Always allow deselection
      newSelected.delete(candidate._id);
    } else {
      // Block selection if max reached
      if (maxSelections !== null && newSelected.size >= maxSelections) {
        return;
      }
      newSelected.add(candidate._id);
    }

    setSelectedCandidates(newSelected);

    if (newSelected.has(candidate._id)) {
      setVote(candidate.positionName, candidate);
    }
  };

  const handleSubmitAllVotes = async () => {
    if (selectedCandidates.size > 0 && voterId) {
      setIsConfirmModalOpen(true);
    }
  };

  const finalizeSubmission = async () => {
    const voteData = {
      VoterId: voterId,
      choices: Array.from(selectedCandidates).map((id) => {
        const candidate = candidates.find((c) => c._id === id);
        return {
          candidateId: id,
          positionName: candidate?.positionName || "",
        };
      }),
    };

    try {
      setIsConfirmModalOpen(false);
      await votesAPI.submit(voteData);
      reset();
      setSelectedCandidates(new Set());
      navigate("/voter/success");
    } catch (error: any) {
      setIsConfirmModalOpen(false);
      alert(error.message || "خطأ في إرسال الأصوات");
    }
  };

  const filteredCandidates = candidates.filter((candidate) =>
    candidate.full_Name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    candidate.positionName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Card is disabled if max is reached and this card is not already selected
  const isCardDisabled = (candidateId: string) =>
    maxSelections !== null &&
    selectedCandidates.size >= maxSelections &&
    !selectedCandidates.has(candidateId);

  const isAtLimit = maxSelections !== null && selectedCandidates.size >= maxSelections;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        جاري التحميل...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-red-500 mb-4">{error}</p>
        <Button onClick={() => window.location.reload()}>إعادة المحاولة</Button>
      </div>
    );
  }

  return (
    <div className="relative w-full min-h-screen bg-white overflow-hidden">
      <img className="absolute inset-0 w-full h-full object-cover" alt="Background" src="/Gemini_image.png" />
      <img className="absolute top-4 right-4 w-[220px] h-[220px] object-cover mb-3" alt="logo" src="/logo.png" />
      <img className="absolute top-4 left-9 w-[190px] h-[190px] object-cover mb-3" alt="logo" src="/slocan.png" />

      <div className="relative z-10 flex flex-col items-center justify-center w-full min-h-screen py-12 px-4">
        <div className="w-full max-w-6xl">
          <h1 className="[font-family:'Public_Sans',Helvetica] font-bold text-[#1a1a1a] text-5xl text-center [direction:rtl] mb-3">
            اختر المرشحين
          </h1>

          <p className="[font-family:'Public_Sans',Helvetica] font-normal text-[#666666] text-2xl text-center [direction:rtl] mb-4">
            اختر المرشحين الذين تريد التصويت لهم.
          </p>

          {/* Max selections hint */}
          {maxSelections !== null && (
            <p className="text-center text-sm font-medium text-gray-500 [direction:rtl] mb-8">
              يمكنك اختيار {maxSelections} مرشح{maxSelections > 1 ? "ين" : ""} كحد أقصى
            </p>
          )}

          {/* Selection summary + limit warning */}
          {selectedCandidates.size > 0 && (
            <div className={`mb-8 p-4 border-2 rounded-2xl text-center [direction:rtl] ${
              isAtLimit ? "bg-amber-50 border-amber-300" : "bg-blue-50 border-blue-200"
            }`}>
              <p className={`text-lg font-semibold ${isAtLimit ? "text-amber-800" : "text-blue-900"}`}>
                تم اختيار {selectedCandidates.size}
                {maxSelections !== null ? ` / ${maxSelections}` : ""} مرشح{selectedCandidates.size > 1 ? "ين" : ""}
              </p>
              {isAtLimit && (
                <p className="text-sm text-amber-600 mt-1">
                  ⚠️ وصلت للحد الأقصى. قم بإلغاء اختيار مرشح لاختيار آخر.
                </p>
              )}
            </div>
          )}


          {/* Candidates Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {filteredCandidates.length > 0 ? (
              filteredCandidates.map((candidate) => (
                <CandidateCard
                  key={candidate._id}
                  candidate={candidate}
                  isSelected={selectedCandidates.has(candidate._id)}
                  disabled={isCardDisabled(candidate._id)}
                  onClick={() => handleCandidateSelect(candidate)}
                />
              ))
            ) : (
              <div className="col-span-full text-center py-12">
                <p className="text-gray-500 text-lg [direction:rtl]">لم يتم العثور على مرشحين</p>
              </div>
            )}
          </div>

          <div className="flex justify-center">
            <Button
              onClick={handleSubmitAllVotes}
              disabled={selectedCandidates.size === 0}
              className={`h-16 px-12 rounded-xl [font-family:'Public_Sans',Helvetica] font-bold text-2xl [direction:rtl] transition-all ${
                selectedCandidates.size > 0
                  ? "bg-[#d7b08e] hover:bg-[#c9a07e] text-[#fef9ee]"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
            >
              تأكيد التصويت
            </Button>
          </div>

          {/* CONFIRMATION MODAL */}
          {isConfirmModalOpen && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setIsConfirmModalOpen(false)}
              />
              <div className="relative bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-300">
                <div className="text-center">
                  <div className="w-20 h-20 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-6">
                    <span className="text-4xl">⚠️</span>
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-4 [direction:rtl]">
                    تنبيه: سيتم تسليم التصويت.
                  </h2>
                  <p className="text-lg text-gray-600 mb-8 [direction:rtl]">
                    هل أنت متأكد من أنك تريد تسليم التصويت لـ {selectedCandidates.size} مرشح{selectedCandidates.size > 1 ? "ين" : ""}؟
                  </p>
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={finalizeSubmission}
                      className="w-full py-4 bg-[#d7b08e] hover:bg-[#c9a07e] text-white rounded-xl font-bold text-lg transition-colors"
                    >
                      نعم، أريد تسليم التصويت
                    </button>
                    <button
                      onClick={() => setIsConfirmModalOpen(false)}
                      className="w-full py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-lg transition-colors"
                    >
                      إلغاء والرجوع للقائمة
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
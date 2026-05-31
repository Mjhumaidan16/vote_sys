import { createContext, useContext, useState, ReactNode } from "react";
import type { Candidate } from "../services/voter.api";
export type ElectionMode = "by_position" | "by_name";

interface VotingContextType {
  electionMode: ElectionMode;
  setElectionMode: (mode: ElectionMode) => void;
  votes: Record<string, Candidate>;
  completedPositions: Set<string>;
  selectedCandidates: Candidate[];
  setVote: (positionName: string,candidate: Candidate) => void;
  toggleCandidate: (candidate: Candidate) => boolean;
  removeVote: (positionName: string) => void;
  reset: () => void;
  setCompleted: (positionName: string) => void;
  clearCompleted: () => void;
}

const VotingContext = createContext<VotingContextType | undefined>(undefined);

export const VotingProvider = ({ children }: { children: ReactNode }) => {
   const [electionMode, setElectionModeState] = useState<ElectionMode>(() => {
    const stored = localStorage.getItem('election_mode');
    return stored === 'by_name' ? 'by_name' : 'by_position';
  });

  const [selectedCandidates, setSelectedCandidates] = useState<Candidate[]>([]);
  const [votes, setVotes] = useState<Record<string, Candidate>>({});  
  const [completedPositions, setCompletedPositions] = useState<Set<string>>(new Set());


  const setElectionMode = (mode: ElectionMode) => {
    setElectionModeState(mode);
    localStorage.setItem('election_mode', mode);
  };


  const setVote = (positionName: string, candidate: Candidate) => {
    setVotes(prev => ({ ...prev, [positionName]: candidate }));
    setCompletedPositions(prev => {
      const next = new Set(prev);
      next.add(positionName);
      return next;
    });
  };


    const toggleCandidate = (candidate: Candidate): boolean => {
    const exists = selectedCandidates.some(
      (c) => c._id === candidate._id
    );
    // REMOVE
    if (exists) {
      setSelectedCandidates((prev) =>
        prev.filter(
          (c) => c._id !== candidate._id
        )
      );

      return true;
    }

    // ADD
    setSelectedCandidates((prev) => [
      ...prev,
      candidate,
    ]);

    return true;
  };

  const removeVote = (
    positionName: string
  ) => {
    setVotes((prev) => {
      const updated = { ...prev };

      delete updated[positionName];

      return updated;
    });

    setCompletedPositions((prev) => {
      const updated = new Set(prev);

      updated.delete(positionName);

      return updated;
    });
  };

  const reset = () => {
    setVotes({});
    setCompletedPositions(new Set());
    setSelectedCandidates([]);
  };

  const setCompleted = (positionName: string) => {
  setCompletedPositions(prev => {
    const next = new Set(prev);
    next.add(positionName);
    return next;
  });
};

const clearCompleted = () => {
  setCompletedPositions(new Set());
};

  return (
    <VotingContext.Provider value={{ electionMode,votes,completedPositions,selectedCandidates,setElectionMode,toggleCandidate,setVote,removeVote,reset,setCompleted,clearCompleted }}>
      {children}
    </VotingContext.Provider>
  );
};

export const useVotingContext = () => {
  const ctx = useContext(VotingContext);
  if (!ctx) throw new Error("useVotingContext must be used within VotingProvider");
  return ctx;
};

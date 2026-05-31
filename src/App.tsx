import React, { useEffect, useState } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from './hooks/useVoterAuth';
import { AdminProtectedRoutes } from './hooks/useAdminAuth';
import {VoterMgmProtectedRoutes} from "./hooks/useVoterMgmAuth"
import { VotingProvider } from "./context/VotingContext";

import VoterStatusListing from "./page/list/ListPage";

import { SetupWizard } from './page/Managment/SetupWizard';

// Voter Pages
import { EnterTheIdNumber } from "./page/Voter/EnterTheIdNumber";
import { VoteByName } from "./page/Voter/VoteByName";
import { ChoosePositionBeforeVoting } from "./page/Voter/ChoosePositionBeforeVoting";
import { ChoosePositionAfterVoting } from "./page/Voter/ChoosePositionAfterVoting";
import { VoteSuccess } from "./page/Voter/VoteSuccess";

// Admin Pages
import { AdminLogin } from "./page/Admin/AdminLogin";
import { AdminDashboard } from "./page/Admin/AdminDashboard";
import { CurrentCandidates } from "./page/Admin/CurrentCandidates";
import { CreateCandidate } from "./page/Admin/CreateCandidate";
import CreateVoterMgmt from "./page/Admin/CreateVoterMgmt"
import {ElectionReportWrapper} from "./page/pdf/pdfwrapper"
import {ElectionReportNUmWrapper} from "./page/pdf/pdfwrapperNum";
import {VoterListReportWrapper} from "./page/pdf/VoterReportWrapper";
import { ElectionReportwrapperAfter } from "./page/pdf/ElectionReportwrapperAfter";

// Voter Mgmt Pages
import { VoterMangmentLogin } from "./page/VoterManager/VoterMangmentLogin";
import VoterList  from "./page/VoterManager/VoterList";
import VoterForm  from "./page/VoterManager/VoterForm"; 


import { ThemeProvider } from "./context/ThemeContext";





// App Setup State Type
type AppState = 'loading' | 'setup' | 'ready';
 
const App = () => {
  const [appState, setAppState] = useState<AppState>('loading');
  const [orgId, setOrgId] = useState<string | null>(null);
 
  // Check if setup is complete on app load
  useEffect(() => {
    checkSetupStatus();
  }, []);
 
  const checkSetupStatus = async () => {
    try {
      // Try to fetch organizations from backend
      const response = await fetch('http://localhost:8080/api/organizations');
      
      if (response.ok) {
        const data = await response.json();
        
        // If organizations exist, setup is complete
        if (data.total && data.total > 0) {
          setOrgId(data.organizations[0].id);
          setAppState('ready');
        } else {
          // No organizations, show setup wizard
          setAppState('setup');
        }
      } else {
        // If endpoint doesn't exist, assume setup needed
        setAppState('setup');
      }
    } catch (error) {
      console.error('Error checking setup status:', error);
      // Default to setup if we can't check
      setAppState('setup');
    }
  };
 
  const handleSetupComplete = (newOrgId: string) => {
    setOrgId(newOrgId);
    setAppState('ready');
    // Optionally redirect after a short delay
    setTimeout(() => {
      window.location.href = '/admin';
    }, 1500);
  };
 
  // Loading state
  if (appState === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-12 w-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
          <p className="text-white text-lg font-medium">Loading application...</p>
        </div>
      </div>
    );
  }
 
  // Setup state - show wizard
  if (appState === 'setup') {
    return <SetupWizard onComplete={handleSetupComplete} />;
  }

  return (
    <ThemeProvider>
     <VotingProvider>
      <Router>
        <Routes>
          {/* ✅ PUBLIC ROUTES */}
          <Route path="/" element={<EnterTheIdNumber />} />
          <Route path="/admin-login" element={<AdminLogin/>} />
          <Route path="/voterMgmt-login" element={<VoterMangmentLogin/>} />

          <Route path="/live-status" element={<VoterStatusListing />} />

            {/* ✅ VOTER PROTECTED ROUTES - FIXED */}
            <Route path="/voter" element={<ProtectedRoute />}>
           <Route index element={<Navigate to="positions" replace />} />
            <Route path="vote-by-name" element={<VoteByName/>} />
            <Route path="positions" element={<ChoosePositionBeforeVoting />} />
            <Route path="vote/:position" element={<ChoosePositionAfterVoting />} />
            <Route path="success" element={<VoteSuccess />} />
          </Route>

          {/* ✅ ADMIN PROTECTED ROUTES - NEW STRUCTURE */}
          <Route path="/admin" element={<AdminProtectedRoutes />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="candidates" element={<CurrentCandidates />} />
            <Route path="candidates/create" element={<CreateCandidate />} />
            <Route path="candidates/:id/edit" element={<CreateCandidate />} />
            <Route path="/admin/staff" element={<CreateVoterMgmt />} />
            <Route path="print/election-report" element={<ElectionReportWrapper />} />
            <Route path="print/election-total-report" element={<ElectionReportNUmWrapper />} />
            <Route path="print/election-report2" element={<ElectionReportwrapperAfter />} />
            <Route path="print/voter-report" element={<VoterListReportWrapper />} />
          </Route>




          {/* ✅ Voter Mgmt PROTECTED ROUTES - NEW STRUCTURE */}
          <Route path="/voterMgmt" element={<VoterMgmProtectedRoutes />}>
            <Route index element={<Navigate to="voters" replace />} />
            <Route path="voters" element={<VoterList />} />
            <Route path="voter/create" element={<VoterForm />} />
            <Route path="voter/:voterId/edit" element={<VoterForm />} />
          </Route>


          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </VotingProvider>
      </ThemeProvider>  
  );
};

export default App;

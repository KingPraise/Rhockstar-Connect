"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { getJobs, JobListing, createJob, updateJobStatus, deleteJob } from "@/lib/services/jobs";
import { Plus, Briefcase, Users, Activity, Eye, Trash2, Loader2, Crown, Sparkles, Building2, X, MapPin, DollarSign, ChevronDown, CheckCircle2, RotateCcw } from "lucide-react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import JobImportModal from "@/components/jobs/JobImportModal";
import BottomSheet from "@/components/ui/BottomSheet";
import { ParsedJobData } from "@/lib/utils/jobParser";

export default function EmployerDashboardPage() {
  const { profile } = useAuthStore();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPostModal, setShowPostModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [jobToDelete, setJobToDelete] = useState<JobListing | null>(null);
  const [deletingJob, setDeletingJob] = useState(false);

  // New Job Form State
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [type, setType] = useState<'Full-time' | 'Part-time' | 'Contract' | 'Remote' | 'Internship'>("Full-time");
  const [salary, setSalary] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile?.uid) {
      loadJobs();
    }
  }, [profile?.uid]);

  const loadJobs = async () => {
    if (!profile) return;
    setLoading(true);
    const res = await getJobs({ companyId: profile.uid });
    if (res.success && res.jobs) {
      setJobs(res.jobs);
    }
    setLoading(false);
  };

  const handleImportJob = (parsed: ParsedJobData) => {
    if (parsed.title) setTitle(parsed.title);
    if (parsed.company) setCompany(parsed.company);
    if (parsed.location) setLocation(parsed.location);
    if (parsed.type) setType(parsed.type);
    if (parsed.salary) setSalary(parsed.salary);
    if (parsed.description) setDescription(parsed.description);
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    
    const companyName = company.trim() || profile.fullName || "Company";
    const res = await createJob({
      title,
      company: companyName,
      customCompany: company.trim() || undefined,
      location,
      type,
      salary,
      description
    }, profile.uid);

    if (res.success) {
      toast.success("Job posted successfully!");
      setShowPostModal(false);
      setTitle("");
      setCompany("");
      setLocation("");
      setSalary("");
      setDescription("");
      loadJobs();
    } else {
      toast.error(res.error || "Failed to post job");
    }
    setSubmitting(false);
  };

  const handleToggleJobStatus = async (job: JobListing) => {
    const nextStatus = job.status === "filled" ? "open" : "filled";
    const res = await updateJobStatus(job.id, nextStatus);
    if (res.success) {
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j)));
      toast.success(nextStatus === "filled" ? "Vacancy marked as Filled!" : "Vacancy reopened for applicants!");
    } else {
      toast.error(res.error || "Failed to update job status");
    }
  };

  const handleDeleteJob = (job: JobListing) => {
    setJobToDelete(job);
  };

  const confirmDeleteJob = async () => {
    if (!jobToDelete) return;
    setDeletingJob(true);
    const res = await deleteJob(jobToDelete.id);
    if (res.success) {
      setJobs((prev) => prev.filter((j) => j.id !== jobToDelete.id));
      toast.success("Job post deleted.");
      setJobToDelete(null);
    } else {
      toast.error(res.error || "Failed to delete job post");
    }
    setDeletingJob(false);
  };

  const isEmployer = profile?.accountType === 'employer' || profile?.role === 'admin' || (profile as any)?.role === 'employer';
  const isElite = profile?.subscriptionTier === 'elite' || profile?.role === 'admin';

  if (!profile || !isEmployer || !isElite) {
    return (
      <div className="max-w-2xl mx-auto p-8 my-12 neo-card bg-slate-900/60 backdrop-blur-md border border-amber-500/30 rounded-3xl text-center shadow-[0_0_50px_rgba(245,158,11,0.15)] space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-inner">
          <Crown className="h-8 w-8" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight mb-2">Employer Access & Elite Plan Required</h1>
          <p className="text-slate-300 text-base leading-relaxed max-w-md mx-auto">
            Posting job listings and recruiting top talent on Rhockstar Connect requires an <span className="text-amber-400 font-bold">Employer Account</span> with an active <span className="text-amber-400 font-bold">Elite Membership</span> ($5/mo).
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {!isElite && (
            <Link 
              href="/premium" 
              className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-extrabold rounded-2xl shadow-xl hover:scale-105 transition-all flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 fill-slate-950" />
              Upgrade to Elite ($5/mo)
            </Link>
          )}

          {!isEmployer && (
            <Link 
              href="/settings" 
              className="w-full sm:w-auto px-6 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2"
            >
              <Building2 className="w-4 h-4 text-brand" />
              Switch Account to Employer
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Employer Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your job postings and applicants.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Link 
            href={`/company/${profile?.username}`}
            className="flex items-center justify-center gap-2 bg-slate-800 text-white px-6 py-2.5 rounded-full font-medium hover:bg-slate-700 transition-colors border border-white/10"
          >
            <Building2 className="h-5 w-5" />
            View Public Profile
          </Link>
          <button 
            onClick={() => setShowPostModal(true)}
            className="flex items-center justify-center gap-2 bg-[#6B8AFD] text-white px-6 py-2.5 rounded-full font-medium hover:bg-blue-600 transition-colors shadow-[0_0_20px_rgba(107,138,253,0.3)] hover:shadow-[0_0_30px_rgba(107,138,253,0.5)]"
          >
            <Plus className="h-5 w-5" />
            Post New Job
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="neo-card bg-slate-900/60 backdrop-blur-md rounded-3xl p-6 border border-white/5 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-brand/10 rounded-2xl border border-brand/20">
              <Briefcase className="h-6 w-6 text-brand" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Jobs</p>
              <h3 className="text-3xl font-extrabold text-white mt-0.5">{jobs.length}</h3>
            </div>
          </div>
        </div>
        <div className="neo-card bg-slate-900/60 backdrop-blur-md rounded-3xl p-6 border border-white/5 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-brand-purple/10 rounded-2xl border border-brand-purple/20">
              <Users className="h-6 w-6 text-brand-purple" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Applicants</p>
              <h3 className="text-3xl font-extrabold text-white mt-0.5">{jobs.reduce((acc, j) => acc + (j.applicantsCount || 0), 0)}</h3>
            </div>
          </div>
        </div>
        <div className="neo-card bg-slate-900/60 backdrop-blur-md rounded-3xl p-6 border border-white/5 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-emerald-500/10 rounded-2xl border border-emerald-500/20">
              <Activity className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Profile Views</p>
              <h3 className="text-3xl font-extrabold text-white mt-0.5">24</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Jobs List */}
      <div className="neo-card bg-slate-900/60 backdrop-blur-md rounded-3xl border border-white/5 shadow-2xl overflow-hidden">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-slate-900/80">
          <h2 className="text-xl font-bold text-white">Your Postings</h2>
          <span className="text-xs font-bold text-slate-400">{jobs.length} Published</span>
        </div>
        
        {loading ? (
          <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-brand" />
            <span>Loading job postings...</span>
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <Briefcase className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-lg font-bold text-white">No jobs posted yet</h3>
            <p className="text-slate-400 text-sm max-w-sm mx-auto">Create your first job listing to start attracting talent to your company.</p>
            <button 
              onClick={() => setShowPostModal(true)}
              className="px-6 py-2.5 bg-brand text-white font-bold rounded-xl hover:scale-105 transition-transform"
            >
              Post a job now
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {jobs.map(job => (
              <div key={job.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-800/60 transition-all group">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="text-lg font-bold text-white group-hover:text-brand transition-colors">{job.title}</h3>
                    {job.status === 'filled' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Filled
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand/15 text-brand border border-brand/30">
                        Open
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
                    <span>📍 {job.location}</span>
                    <span className="w-1 h-1 bg-slate-600 rounded-full"></span>
                    <span>💼 {job.type}</span>
                    <span className="w-1 h-1 bg-slate-600 rounded-full"></span>
                    <span>📅 Posted {job.postedAt}</span>
                  </div>
                </div>
                
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link 
                    href={`/employer/${job.id}`}
                    className="flex items-center gap-2 px-4 py-2 bg-brand/10 border border-brand/30 text-brand rounded-xl font-bold text-xs hover:bg-brand hover:text-white transition-all shadow-lg"
                  >
                    <Users className="h-4 w-4" />
                    Applicants ({job.applicantsCount || 0})
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleToggleJobStatus(job)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs border transition-all ${
                      job.status === 'filled'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950'
                    }`}
                  >
                    {job.status === 'filled' ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reopen</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Filled</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteJob(job)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-600 hover:text-white font-bold text-xs transition-all"
                    title="Delete job listing"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Post Job Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl bg-slate-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/5 bg-slate-900/90">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-brand/10 text-brand flex items-center justify-center font-bold text-lg border border-brand/20">
                  <Briefcase className="w-5 h-5 text-brand" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">Post a New Job</h2>
                  <p className="text-xs text-slate-400">Reach thousands of top talent across the network</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-brand/20 to-purple-500/20 hover:from-brand/30 hover:to-purple-500/30 text-brand border border-brand/40 rounded-xl font-extrabold text-xs transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-brand animate-pulse" />
                  AI Auto-Fill
                </button>
                <button 
                  onClick={() => setShowPostModal(false)}
                  className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <form onSubmit={handlePostJob} className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
              
              {/* Quick AI auto-fill banner */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-brand/10 via-purple-500/10 to-transparent border border-brand/25 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-brand/20 text-brand flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-brand" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      Fast Auto-Fill with AI
                      <span className="text-[9px] bg-brand text-slate-950 font-black px-1.5 py-0.2 rounded-full">New</span>
                    </div>
                    <div className="text-[11px] text-slate-400">Paste text or upload a spec to prefill this form in seconds</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="px-3 py-1.5 bg-brand text-slate-950 font-extrabold text-xs rounded-xl hover:bg-brand-hover transition-all shrink-0 shadow-sm"
                >
                  Paste Listing
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 text-left">
                    <label className="text-sm font-extrabold text-slate-200">Job Title <span className="text-rose-500">*</span></label>
                    <input 
                      type="text" 
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Senior Full-Stack Engineer"
                      className="neo-input text-sm"
                      required
                    />
                  </div>

                  <div className="space-y-2 text-left">
                    <label className="text-sm font-extrabold text-slate-200">Company / Brand Name</label>
                    <div className="relative">
                      <Building2 className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input 
                        type="text" 
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder={profile?.fullName || "e.g. Rainha Hair"}
                        className="neo-input pl-12 text-sm"
                      />
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 text-left">
                    <label className="text-sm font-extrabold text-slate-200">Employment Type <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <Briefcase className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 z-10" />
                      <select 
                        value={type}
                        onChange={(e) => setType(e.target.value as any)}
                        className="neo-input pl-12 pr-10 text-sm cursor-pointer appearance-none"
                      >
                        <option value="Full-time" className="bg-slate-900 text-white">Full-time</option>
                        <option value="Part-time" className="bg-slate-900 text-white">Part-time</option>
                        <option value="Contract" className="bg-slate-900 text-white">Contract</option>
                        <option value="Remote" className="bg-slate-900 text-white">Remote</option>
                        <option value="Internship" className="bg-slate-900 text-white">Internship</option>
                      </select>
                      <ChevronDown className="w-5 h-5 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  
                  <div className="space-y-2 text-left">
                    <label className="text-sm font-extrabold text-slate-200">Location <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <MapPin className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input 
                        type="text" 
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Lagos or Remote"
                        className="neo-input pl-12 text-sm"
                        required
                      />
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2 text-left">
                  <label className="text-sm font-extrabold text-slate-200">Salary / Compensation <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <DollarSign className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input 
                      type="text" 
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                      placeholder="e.g. ₦150,000–₦200,000 per month"
                      className="neo-input pl-12 text-sm"
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2 text-left">
                  <label className="text-sm font-extrabold text-slate-200">Job Description & Requirements <span className="text-rose-500">*</span></label>
                  <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detail key responsibilities, qualifications, stack, and application guidelines..." 
                    rows={8}
                    className="neo-input text-sm resize-y leading-relaxed font-mono"
                    required
                  ></textarea>
                </div>
              </div>
              
              <div className="pt-4 flex items-center justify-between gap-3 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="text-xs text-brand hover:underline font-bold flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Import text again
                </button>

                <div className="flex items-center gap-3">
                  <button 
                    type="button"
                    onClick={() => setShowPostModal(false)}
                    className="px-5 py-2.5 text-slate-400 font-bold hover:bg-slate-800 rounded-xl transition-colors text-sm"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-brand text-white font-bold rounded-xl hover:scale-105 transition-transform disabled:opacity-70 text-sm flex items-center gap-2 shadow-[0_0_15px_rgba(56,189,248,0.4)]"
                  >
                    {submitting ? "Posting..." : "Post Job"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Smart Import Modal */}
      <JobImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImportJob}
      />

      {/* Native Bottom-Sheet Delete Confirmation */}
      <BottomSheet
        isOpen={Boolean(jobToDelete)}
        onClose={() => !deletingJob && setJobToDelete(null)}
        title="Delete Job Posting"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            Are you sure you want to permanently delete{" "}
            <span className="font-bold text-white">&ldquo;{jobToDelete?.title}&rdquo;</span>?
            This action cannot be undone.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={deletingJob}
              onClick={() => setJobToDelete(null)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingJob}
              onClick={confirmDeleteJob}
              className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {deletingJob ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              <span>{deletingJob ? "Deleting..." : "Delete Job"}</span>
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

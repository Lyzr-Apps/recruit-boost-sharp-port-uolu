'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import { FiSearch, FiUsers, FiBarChart2, FiCalendar, FiDollarSign, FiFileText, FiHome, FiChevronDown, FiChevronUp, FiCheck, FiX, FiAlertTriangle, FiClock, FiMail, FiTrendingUp, FiTarget, FiDownload, FiSend, FiRefreshCw, FiMessageSquare, FiExternalLink, FiMapPin, FiBriefcase, FiLink, FiCheckCircle, FiXCircle, FiAlertCircle, FiArrowRight, FiMenu } from 'react-icons/fi'
import { HiSparkles } from 'react-icons/hi'

// ─── CONSTANTS ──────────────────────────────────────────────────
const AGENT_IDS = {
  SOURCING: '69a0cdb56167682be760d7b9',
  MATCHING: '69a0cdda8b338c70acb55a46',
  EVALUATION: '69a0cdb56167682be760d7bb',
  SCHEDULER: '69a0cddb9a5809ed24e84934',
  ANALYSIS: '69a0cdda8b338c70acb55a48',
  COMPENSATION: '69a0cdb63f9dfbc50f777814',
  OFFER: '69a0cdb79a5809ed24e84932',
}

const AGENTS_INFO = [
  { id: AGENT_IDS.SOURCING, name: 'Candidate Sourcing', model: 'Perplexity sonar-pro', stage: 'sourcing' },
  { id: AGENT_IDS.MATCHING, name: 'Candidate Matching', model: 'Claude Sonnet 4.5', stage: 'matching' },
  { id: AGENT_IDS.EVALUATION, name: 'Candidate Evaluation', model: 'GPT-5.2', stage: 'evaluation' },
  { id: AGENT_IDS.SCHEDULER, name: 'Interview Scheduler', model: 'GPT-4.1 + Tools', stage: 'scheduling' },
  { id: AGENT_IDS.ANALYSIS, name: 'Interview Analysis', model: 'Claude Sonnet 4.5', stage: 'analysis' },
  { id: AGENT_IDS.COMPENSATION, name: 'Compensation', model: 'Perplexity sonar-pro', stage: 'compensation' },
  { id: AGENT_IDS.OFFER, name: 'Offer Generator', model: 'GPT-5.2', stage: 'offer' },
]

const THEME_VARS = {
  '--background': '160 35% 96%',
  '--foreground': '160 35% 8%',
  '--card': '160 30% 99%',
  '--card-foreground': '160 35% 8%',
  '--primary': '160 85% 35%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '160 30% 93%',
  '--secondary-foreground': '160 35% 12%',
  '--accent': '45 95% 50%',
  '--accent-foreground': '160 35% 8%',
  '--destructive': '0 84% 60%',
  '--muted': '160 25% 90%',
  '--muted-foreground': '160 25% 40%',
  '--border': '160 28% 88%',
  '--input': '160 25% 85%',
  '--ring': '160 85% 35%',
  '--radius': '0.875rem',
} as React.CSSProperties

// ─── TYPES ──────────────────────────────────────────────────────
type ScreenId = 'dashboard' | 'sourcing' | 'matching' | 'evaluation' | 'scheduling' | 'analysis' | 'compensation' | 'offer'

interface SourcedCandidate {
  name: string
  current_role: string
  company: string
  location: string
  key_skills: string[]
  experience_years: number
  platform_source: string
  profile_url: string
  relevance_score: number
  summary: string
  selected?: boolean
}

interface RankedCandidate {
  rank: number
  name: string
  match_score: number
  matching_skills: string[]
  gaps: string[]
  rationale: string
  experience_summary: string
  selected?: boolean
}

interface CompetencyScore {
  competency: string
  score: number
  notes: string
}

interface EvaluationResult {
  candidate_name: string
  overall_score: number
  competency_scores: CompetencyScore[]
  strengths: string[]
  concerns: string[]
  questions_asked: { question: string; expected_answer_summary: string }[]
  suitability_rating: string
  summary: string
}

interface ScheduleResult {
  status: string
  scheduled_time: string
  meeting_link: string
  attendees: string[]
  calendar_event_id: string
  confirmation_sent: boolean
  message: string
}

interface AnalysisResult {
  candidate_name: string
  overall_rating: string
  overall_score: number
  competency_scores: CompetencyScore[]
  strengths: string[]
  weaknesses: string[]
  red_flags: string[]
  recommendation: string
  summary: string
}

interface CompensationResult {
  recommended_salary: { min: number; mid: number; max: number }
  market_benchmark: { percentile_25: number; median: number; percentile_75: number }
  candidate_position: string
  negotiation_talking_points: string[]
  counter_offer_strategies: { scenario: string; strategy: string; suggested_response: string }[]
  budget_analysis: string
  recommendation_summary: string
}

interface OfferResult {
  offer_letter_content: string
  candidate_name: string
  role_title: string
  salary: string
  start_date: string
  status: string
}

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
}

// ─── PARSE AGENT RESPONSE ──────────────────────────────────────
function parseAgentResponse(result: AIAgentResponse): any {
  if (!result.success) return null
  const response = result.response
  if (!response) return null
  if (response.result && typeof response.result === 'object') {
    const r = response.result as any
    if (r.result && typeof r.result === 'object') {
      return r.result
    }
    return r
  }
  if (result.raw_response) {
    try {
      const parsed = JSON.parse(result.raw_response)
      if (parsed.result) return parsed.result
      return parsed
    } catch { /* ignore */ }
  }
  if (response.message) {
    try {
      const parsed = JSON.parse(response.message)
      if (parsed.result) return parsed.result
      return parsed
    } catch {
      return { text: response.message }
    }
  }
  return null
}

// ─── MARKDOWN RENDERER ─────────────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── SAMPLE DATA ────────────────────────────────────────────────
const SAMPLE_SOURCED: SourcedCandidate[] = [
  { name: 'Sarah Chen', current_role: 'Senior Software Engineer', company: 'Google', location: 'San Francisco, CA', key_skills: ['React', 'TypeScript', 'Node.js', 'System Design', 'AWS'], experience_years: 8, platform_source: 'LinkedIn', profile_url: 'https://linkedin.com/in/sarachen', relevance_score: 92, summary: 'Full-stack engineer with 8 years at top tech companies. Led multiple product launches and architected scalable microservices.' },
  { name: 'James Rodriguez', current_role: 'Staff Engineer', company: 'Meta', location: 'Seattle, WA', key_skills: ['Python', 'React', 'Distributed Systems', 'Kubernetes'], experience_years: 10, platform_source: 'LinkedIn', profile_url: 'https://linkedin.com/in/jamesrodriguez', relevance_score: 88, summary: 'Experienced staff engineer with expertise in scalable distributed architectures and team leadership.' },
  { name: 'Priya Patel', current_role: 'Engineering Manager', company: 'Stripe', location: 'New York, NY', key_skills: ['Leadership', 'React', 'Go', 'Microservices'], experience_years: 12, platform_source: 'Indeed', profile_url: 'https://linkedin.com/in/priyapatel', relevance_score: 85, summary: 'Engineering manager transitioning back to IC role. Strong technical background with payments expertise.' },
  { name: 'Alex Kim', current_role: 'Frontend Lead', company: 'Airbnb', location: 'Remote', key_skills: ['React', 'Next.js', 'GraphQL', 'Design Systems'], experience_years: 6, platform_source: 'LinkedIn', profile_url: 'https://linkedin.com/in/alexkim', relevance_score: 82, summary: 'Frontend specialist with deep React expertise. Built design system from scratch serving 200+ engineers.' },
]

const SAMPLE_RANKED: RankedCandidate[] = [
  { rank: 1, name: 'Sarah Chen', match_score: 94, matching_skills: ['React', 'TypeScript', 'Node.js', 'AWS'], gaps: ['GraphQL'], rationale: 'Excellent technical match with strong full-stack capabilities. Minor gap in GraphQL easily addressable given her rapid learning track record.', experience_summary: '8 years at Google, led 3 major product launches', selected: false },
  { rank: 2, name: 'James Rodriguez', match_score: 88, matching_skills: ['React', 'Python', 'Distributed Systems'], gaps: ['TypeScript', 'Next.js'], rationale: 'Strong systems background. TypeScript gap is manageable given Python expertise. Outstanding architecture skills.', experience_summary: '10 years at Meta, architect of core platform serving 2B users', selected: false },
  { rank: 3, name: 'Alex Kim', match_score: 85, matching_skills: ['React', 'Next.js', 'GraphQL'], gaps: ['Backend experience', 'AWS'], rationale: 'Outstanding frontend skills but limited backend and cloud experience. Would excel in a frontend-heavy role.', experience_summary: '6 years at Airbnb, built design system from scratch', selected: false },
]

const SAMPLE_EVAL: EvaluationResult = {
  candidate_name: 'Sarah Chen',
  overall_score: 88,
  competency_scores: [
    { competency: 'Technical Skills', score: 92, notes: 'Demonstrated deep understanding of React patterns and system design principles.' },
    { competency: 'Problem Solving', score: 85, notes: 'Structured approach to breaking down complex problems with clear trade-off analysis.' },
    { competency: 'Communication', score: 90, notes: 'Clear and concise communication style. Explains technical concepts effectively.' },
    { competency: 'Leadership', score: 82, notes: 'Has led teams of 5-8 engineers. Shows potential for growth in strategic thinking.' },
  ],
  strengths: ['Exceptional React and TypeScript expertise', 'Strong system design thinking', 'Great communicator with cross-functional experience'],
  concerns: ['Limited GraphQL experience', 'Prefers collaborative over solo work environments'],
  questions_asked: [
    { question: 'Describe a time you redesigned a legacy system.', expected_answer_summary: 'Should demonstrate incremental migration strategy with risk mitigation.' },
    { question: 'How do you approach performance optimization?', expected_answer_summary: 'Should mention profiling, lazy loading, memoization, and metrics-driven decisions.' },
  ],
  suitability_rating: 'Strong Hire',
  summary: 'Sarah demonstrates exceptional technical skills and communication abilities. Her 8 years of experience at Google have prepared her well for senior-level challenges. Highly recommended for the role.',
}

// ─── ERROR BOUNDARY ─────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── SMALL COMPONENTS ───────────────────────────────────────────
function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-muted rounded-lg ${className ?? ''}`} />
}

function CardSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  )
}

function ScoreBadge({ score, size = 'md' }: { score: number; size?: 'sm' | 'md' | 'lg' }) {
  const color = score >= 85 ? 'text-emerald-700 bg-emerald-100' : score >= 70 ? 'text-amber-700 bg-amber-100' : 'text-red-700 bg-red-100'
  const sizeClass = size === 'lg' ? 'text-2xl px-4 py-2' : size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'
  return <span className={`${color} ${sizeClass} font-semibold rounded-full inline-flex items-center`}>{score}%</span>
}

function RatingBadge({ rating }: { rating: string }) {
  const lower = (rating ?? '').toLowerCase()
  let color = 'bg-muted text-muted-foreground'
  if (lower.includes('strong hire') || lower.includes('excellent')) color = 'bg-emerald-100 text-emerald-800'
  else if (lower.includes('hire') || lower.includes('recommend')) color = 'bg-green-100 text-green-800'
  else if (lower.includes('no hire') || lower.includes('reject')) color = 'bg-red-100 text-red-800'
  else if (lower.includes('maybe') || lower.includes('consider')) color = 'bg-amber-100 text-amber-800'
  return <span className={`${color} px-3 py-1 text-sm font-semibold rounded-full`}>{rating}</span>
}

function CompetencyBar({ competency, score, notes }: CompetencyScore) {
  const color = score >= 85 ? 'bg-emerald-500' : score >= 70 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{competency}</span>
        <span className="text-muted-foreground">{score}/100</span>
      </div>
      <div className="w-full bg-muted rounded-full h-2.5">
        <div className={`${color} h-2.5 rounded-full transition-all duration-500`} style={{ width: `${Math.min(score, 100)}%` }} />
      </div>
      {notes && <p className="text-xs text-muted-foreground">{notes}</p>}
    </div>
  )
}

function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 p-4 rounded-2xl border border-red-200 bg-red-50 text-red-800">
      <FiAlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
      <div className="flex-1">
        <p className="text-sm font-medium">Error</p>
        <p className="text-sm mt-1">{message}</p>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="flex items-center gap-1 text-sm font-medium text-red-700 hover:text-red-900 transition-colors">
          <FiRefreshCw className="w-4 h-4" /> Retry
        </button>
      )}
    </div>
  )
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-md">{description}</p>
    </div>
  )
}

// ─── FORMAT CURRENCY ────────────────────────────────────────────
function fmtCurrency(val: number | undefined | null): string {
  if (val === undefined || val === null) return '--'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val)
}

// ─── MAIN PAGE ──────────────────────────────────────────────────
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showSample, setShowSample] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Sourcing
  const [jobDescription, setJobDescription] = useState('')
  const [skillTags, setSkillTags] = useState<string[]>([])
  const [skillInput, setSkillInput] = useState('')
  const [sourcedCandidates, setSourcedCandidates] = useState<SourcedCandidate[]>([])
  const [sourcingMeta, setSourcingMeta] = useState<{ total_found?: number; search_query_used?: string }>({})

  // Matching
  const [rankedCandidates, setRankedCandidates] = useState<RankedCandidate[]>([])
  const [matchingMeta, setMatchingMeta] = useState<{ job_requirements_analyzed?: string[]; total_evaluated?: number }>({})
  const [expandedRank, setExpandedRank] = useState<number | null>(null)

  // Evaluation
  const [evalCandidateName, setEvalCandidateName] = useState('')
  const [evalMessages, setEvalMessages] = useState<ChatMessage[]>([])
  const [evalInput, setEvalInput] = useState('')
  const [evalResult, setEvalResult] = useState<EvaluationResult | null>(null)

  // Scheduling
  const [schedForm, setSchedForm] = useState({ candidateEmail: '', interviewerEmail: '', dateRange: '', duration: '60', preferredTime: '' })
  const [scheduleResult, setScheduleResult] = useState<ScheduleResult | null>(null)

  // Analysis
  const [interviewNotes, setInterviewNotes] = useState('')
  const [analysisCandidateName, setAnalysisCandidateName] = useState('')
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)

  // Compensation
  const [compForm, setCompForm] = useState({ roleTitle: '', experienceLevel: '', location: '', budgetMin: '', budgetMax: '', expectedSalary: '' })
  const [compensationResult, setCompensationResult] = useState<CompensationResult | null>(null)

  // Offer
  const [offerForm, setOfferForm] = useState({ candidateName: '', role: '', salary: '', startDate: '', reportingManager: '', benefits: '' })
  const [offerResult, setOfferResult] = useState<OfferResult | null>(null)
  const [offerPdfUrl, setOfferPdfUrl] = useState('')

  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [evalMessages])

  // Sample data toggle
  useEffect(() => {
    if (showSample) {
      setSourcedCandidates(SAMPLE_SOURCED)
      setSourcingMeta({ total_found: 4, search_query_used: 'Senior React Engineer' })
      setRankedCandidates(SAMPLE_RANKED)
      setMatchingMeta({ job_requirements_analyzed: ['React', 'TypeScript', 'Node.js', 'AWS', 'System Design'], total_evaluated: 4 })
      setEvalResult(SAMPLE_EVAL)
      setEvalCandidateName('Sarah Chen')
      setJobDescription('We are looking for a Senior Software Engineer with expertise in React, TypeScript, Node.js, and AWS. 5+ years experience required.')
      setSkillTags(['React', 'TypeScript', 'Node.js', 'AWS', 'System Design'])
    } else {
      setSourcedCandidates([])
      setSourcingMeta({})
      setRankedCandidates([])
      setMatchingMeta({})
      setEvalResult(null)
      setEvalCandidateName('')
    }
  }, [showSample])

  const setLoadingKey = useCallback((key: string, val: boolean) => {
    setLoadingStates(prev => ({ ...prev, [key]: val }))
  }, [])
  const setErrorKey = useCallback((key: string, val: string) => {
    setErrors(prev => ({ ...prev, [key]: val }))
  }, [])
  const clearErrorKey = useCallback((key: string) => {
    setErrors(prev => { const n = { ...prev }; delete n[key]; return n })
  }, [])

  // ─── AGENT CALL HANDLERS ─────────────────────────────────────
  const handleSourceCandidates = useCallback(async () => {
    if (!jobDescription.trim()) return
    clearErrorKey('sourcing')
    setLoadingKey('sourcing', true)
    setActiveAgentId(AGENT_IDS.SOURCING)
    try {
      const skills = skillTags.length > 0 ? `\nKey Skills Required: ${skillTags.join(', ')}` : ''
      const message = `Search for candidates matching this job description:\n\n${jobDescription}${skills}\n\nPlease find and return structured candidate profiles with name, current_role, company, location, key_skills, experience_years, platform_source, profile_url, relevance_score, and summary.`
      const result = await callAIAgent(message, AGENT_IDS.SOURCING)
      const data = parseAgentResponse(result)
      if (data) {
        const candidates = Array.isArray(data?.candidates) ? data.candidates : []
        setSourcedCandidates(candidates)
        setSourcingMeta({ total_found: data?.total_found, search_query_used: data?.search_query_used })
      } else {
        setErrorKey('sourcing', result?.error ?? 'Failed to parse sourcing response.')
      }
    } catch (e: any) {
      setErrorKey('sourcing', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('sourcing', false)
      setActiveAgentId(null)
    }
  }, [jobDescription, skillTags, clearErrorKey, setLoadingKey, setErrorKey])

  const handleMatchCandidates = useCallback(async () => {
    if (sourcedCandidates.length === 0) return
    clearErrorKey('matching')
    setLoadingKey('matching', true)
    setActiveAgentId(AGENT_IDS.MATCHING)
    try {
      const selected = sourcedCandidates.filter(c => c.selected)
      const toMatch = selected.length > 0 ? selected : sourcedCandidates
      const list = toMatch.map(c => `- ${c.name}: ${c.current_role} at ${c.company}, Skills: ${Array.isArray(c.key_skills) ? c.key_skills.join(', ') : ''}, ${c.experience_years} years`).join('\n')
      const message = `Rank and score these candidates against job requirements:\n\nJob Description: ${jobDescription}\nRequired Skills: ${skillTags.join(', ')}\n\nCandidates:\n${list}\n\nProvide a scored leaderboard with match rationale for each.`
      const result = await callAIAgent(message, AGENT_IDS.MATCHING)
      const data = parseAgentResponse(result)
      if (data) {
        setRankedCandidates(Array.isArray(data?.ranked_candidates) ? data.ranked_candidates : [])
        setMatchingMeta({ job_requirements_analyzed: Array.isArray(data?.job_requirements_analyzed) ? data.job_requirements_analyzed : [], total_evaluated: data?.total_evaluated })
      } else {
        setErrorKey('matching', result?.error ?? 'Failed to parse matching response.')
      }
    } catch (e: any) {
      setErrorKey('matching', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('matching', false)
      setActiveAgentId(null)
    }
  }, [sourcedCandidates, jobDescription, skillTags, clearErrorKey, setLoadingKey, setErrorKey])

  const handleEvalChat = useCallback(async (userMsg: string) => {
    if (!userMsg.trim()) return
    clearErrorKey('evaluation')
    const newMsgs: ChatMessage[] = [...evalMessages, { role: 'user', content: userMsg }]
    setEvalMessages(newMsgs)
    setEvalInput('')
    setLoadingKey('evaluation', true)
    setActiveAgentId(AGENT_IDS.EVALUATION)
    try {
      const ctx = evalCandidateName ? `Candidate: ${evalCandidateName}. ` : ''
      const result = await callAIAgent(`${ctx}${userMsg}`, AGENT_IDS.EVALUATION)
      const data = parseAgentResponse(result)
      if (data) {
        if (data?.overall_score !== undefined || data?.competency_scores) {
          setEvalResult(data as EvaluationResult)
          setEvalMessages(prev => [...prev, { role: 'agent', content: data?.summary ?? 'Evaluation complete. See the report panel.' }])
        } else if (data?.text) {
          setEvalMessages(prev => [...prev, { role: 'agent', content: data.text }])
        } else {
          const txt = result?.response?.message ?? JSON.stringify(data)
          setEvalMessages(prev => [...prev, { role: 'agent', content: txt }])
        }
      } else {
        setErrorKey('evaluation', result?.error ?? 'Failed to get evaluation response.')
      }
    } catch (e: any) {
      setErrorKey('evaluation', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('evaluation', false)
      setActiveAgentId(null)
    }
  }, [evalMessages, evalCandidateName, clearErrorKey, setLoadingKey, setErrorKey])

  const handleStartScreening = useCallback(async () => {
    if (!evalCandidateName) return
    const msg = `Start a screening evaluation for candidate ${evalCandidateName} for the role: ${jobDescription || 'Software Engineer'}. Ask relevant screening questions one at a time.`
    await handleEvalChat(msg)
  }, [evalCandidateName, jobDescription, handleEvalChat])

  const handleScheduleInterview = useCallback(async () => {
    if (!schedForm.candidateEmail || !schedForm.interviewerEmail) return
    clearErrorKey('scheduling')
    setLoadingKey('scheduling', true)
    setActiveAgentId(AGENT_IDS.SCHEDULER)
    try {
      const message = `Schedule an interview meeting.\n\nCandidate email: ${schedForm.candidateEmail}\nInterviewer email: ${schedForm.interviewerEmail}\nPreferred date range: ${schedForm.dateRange || 'Next week'}\nDuration: ${schedForm.duration} minutes\nPreferred time: ${schedForm.preferredTime || 'Morning (9am-12pm)'}\n\nCheck availability, create a Google Calendar event with a Meet link, and send confirmation emails.`
      const result = await callAIAgent(message, AGENT_IDS.SCHEDULER)
      const data = parseAgentResponse(result)
      if (data) {
        setScheduleResult(data as ScheduleResult)
      } else {
        setErrorKey('scheduling', result?.error ?? 'Failed to schedule interview.')
      }
    } catch (e: any) {
      setErrorKey('scheduling', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('scheduling', false)
      setActiveAgentId(null)
    }
  }, [schedForm, clearErrorKey, setLoadingKey, setErrorKey])

  const handleAnalyzeInterview = useCallback(async () => {
    if (!interviewNotes.trim()) return
    clearErrorKey('analysis')
    setLoadingKey('analysis', true)
    setActiveAgentId(AGENT_IDS.ANALYSIS)
    try {
      const candidateCtx = analysisCandidateName ? `Candidate: ${analysisCandidateName}\n\n` : ''
      const message = `Analyze the following interview transcript/notes and provide a structured evaluation:\n\n${candidateCtx}Interview Notes:\n${interviewNotes}\n\nProvide competency scores, strengths, weaknesses, red flags, and an overall hire/no-hire recommendation.`
      const result = await callAIAgent(message, AGENT_IDS.ANALYSIS)
      const data = parseAgentResponse(result)
      if (data) {
        setAnalysisResult(data as AnalysisResult)
      } else {
        setErrorKey('analysis', result?.error ?? 'Failed to analyze interview.')
      }
    } catch (e: any) {
      setErrorKey('analysis', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('analysis', false)
      setActiveAgentId(null)
    }
  }, [interviewNotes, analysisCandidateName, clearErrorKey, setLoadingKey, setErrorKey])

  const handleGetCompensation = useCallback(async () => {
    if (!compForm.roleTitle) return
    clearErrorKey('compensation')
    setLoadingKey('compensation', true)
    setActiveAgentId(AGENT_IDS.COMPENSATION)
    try {
      const message = `Provide compensation recommendations for:\n\nRole: ${compForm.roleTitle}\nExperience Level: ${compForm.experienceLevel || 'Mid-Senior'}\nLocation: ${compForm.location || 'United States'}\nInternal Budget Range: $${compForm.budgetMin || '100000'} - $${compForm.budgetMax || '180000'}\nCandidate Expected Salary: $${compForm.expectedSalary || 'Not disclosed'}\n\nProvide market benchmarks, recommended salary range, negotiation talking points, and counter-offer strategies.`
      const result = await callAIAgent(message, AGENT_IDS.COMPENSATION)
      const data = parseAgentResponse(result)
      if (data) {
        setCompensationResult(data as CompensationResult)
      } else {
        setErrorKey('compensation', result?.error ?? 'Failed to get compensation data.')
      }
    } catch (e: any) {
      setErrorKey('compensation', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('compensation', false)
      setActiveAgentId(null)
    }
  }, [compForm, clearErrorKey, setLoadingKey, setErrorKey])

  const handleGenerateOffer = useCallback(async () => {
    if (!offerForm.candidateName || !offerForm.role) return
    clearErrorKey('offer')
    setLoadingKey('offer', true)
    setActiveAgentId(AGENT_IDS.OFFER)
    try {
      const message = `Generate a professional offer letter:\n\nCandidate Name: ${offerForm.candidateName}\nRole: ${offerForm.role}\nSalary: ${offerForm.salary || 'To be determined'}\nStart Date: ${offerForm.startDate || 'To be determined'}\nReporting Manager: ${offerForm.reportingManager || 'To be determined'}\nBenefits: ${offerForm.benefits || 'Standard company benefits package'}\n\nGenerate a complete, professional offer letter.`
      const result = await callAIAgent(message, AGENT_IDS.OFFER)
      const data = parseAgentResponse(result)
      if (data) setOfferResult(data as OfferResult)
      const files = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs!.artifact_files : []
      if (files.length > 0 && files[0]?.file_url) setOfferPdfUrl(files[0].file_url)
      if (!data) setErrorKey('offer', result?.error ?? 'Failed to generate offer letter.')
    } catch (e: any) {
      setErrorKey('offer', e?.message ?? 'Network error')
    } finally {
      setLoadingKey('offer', false)
      setActiveAgentId(null)
    }
  }, [offerForm, clearErrorKey, setLoadingKey, setErrorKey])

  // Skill tag helpers
  const addSkillTag = useCallback(() => {
    const s = skillInput.trim()
    if (s && !skillTags.includes(s)) { setSkillTags(prev => [...prev, s]); setSkillInput('') }
  }, [skillInput, skillTags])
  const removeSkillTag = useCallback((tag: string) => { setSkillTags(prev => prev.filter(t => t !== tag)) }, [])

  // Selection toggles
  const toggleSourced = useCallback((idx: number) => {
    setSourcedCandidates(prev => prev.map((c, i) => i === idx ? { ...c, selected: !c.selected } : c))
  }, [])
  const toggleRanked = useCallback((idx: number) => {
    setRankedCandidates(prev => prev.map((c, i) => i === idx ? { ...c, selected: !c.selected } : c))
  }, [])

  // Nav items
  const navItems: { id: ScreenId; icon: React.ElementType; label: string; count?: number }[] = [
    { id: 'dashboard', icon: FiHome, label: 'Dashboard' },
    { id: 'sourcing', icon: FiSearch, label: 'Sourcing', count: sourcedCandidates.length },
    { id: 'matching', icon: FiTarget, label: 'Matching', count: rankedCandidates.length },
    { id: 'evaluation', icon: FiMessageSquare, label: 'Evaluation' },
    { id: 'scheduling', icon: FiCalendar, label: 'Scheduling' },
    { id: 'analysis', icon: FiBarChart2, label: 'Analysis' },
    { id: 'compensation', icon: FiDollarSign, label: 'Compensation' },
    { id: 'offer', icon: FiFileText, label: 'Offer' },
  ]

  // Stage counts
  const stageCounts = {
    sourced: sourcedCandidates.length,
    matched: rankedCandidates.length,
    evaluated: evalResult ? 1 : 0,
    scheduled: scheduleResult ? 1 : 0,
    analyzed: analysisResult ? 1 : 0,
    compensated: compensationResult ? 1 : 0,
    offered: offerResult ? 1 : 0,
  }

  // Screen descriptions
  const screenDescriptions: Record<ScreenId, string> = {
    dashboard: 'Overview of your recruitment pipeline',
    sourcing: 'Search and discover qualified candidates',
    matching: 'Rank candidates against job requirements',
    evaluation: 'Conduct AI-powered candidate screening',
    scheduling: 'Schedule interviews with calendar integration',
    analysis: 'Analyze interview transcripts and notes',
    compensation: 'Market-based compensation recommendations',
    offer: 'Generate professional offer letters',
  }

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans flex">
        <div className="fixed inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, hsl(160 40% 94%) 0%, hsl(180 35% 93%) 30%, hsl(160 35% 95%) 60%, hsl(140 40% 94%) 100%)' }} />

        {/* SIDEBAR */}
        <aside className={`relative z-20 flex flex-col border-r border-border bg-card/80 backdrop-blur-xl transition-all duration-300 ${sidebarCollapsed ? 'w-16' : 'w-60'}`}>
          <div className="flex items-center gap-3 px-4 py-5 border-b border-border">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
              <HiSparkles className="w-5 h-5 text-white" />
            </div>
            {!sidebarCollapsed && <span className="text-lg font-semibold tracking-tight">RecruitFlow</span>}
          </div>
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="absolute -right-3 top-16 w-6 h-6 rounded-full bg-card border border-border shadow-sm flex items-center justify-center hover:bg-secondary transition-colors z-30">
            <FiMenu className="w-3 h-3" />
          </button>
          <nav className="flex-1 py-4 space-y-1 px-2 overflow-y-auto">
            {navItems.map(item => {
              const isActive = activeScreen === item.id
              return (
                <button key={item.id} onClick={() => setActiveScreen(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${isActive ? 'bg-primary text-white shadow-md shadow-primary/25' : 'text-foreground/70 hover:bg-secondary hover:text-foreground'}`}>
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  {!sidebarCollapsed && (
                    <>
                      <span className="flex-1 text-left">{item.label}</span>
                      {(item.count ?? 0) > 0 && <span className={`text-xs px-2 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'}`}>{item.count}</span>}
                    </>
                  )}
                </button>
              )
            })}
          </nav>
          {!sidebarCollapsed && (
            <div className="p-3 border-t border-border">
              <p className="text-xs font-medium text-muted-foreground mb-2">AI Agents</p>
              <div className="space-y-1">
                {AGENTS_INFO.map(agent => (
                  <div key={agent.id} className="flex items-center gap-2 text-xs">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
                    <span className="text-muted-foreground truncate">{agent.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* MAIN CONTENT */}
        <main className="relative z-10 flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* TOP BAR */}
          <header className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 border-b border-border bg-card/60 backdrop-blur-xl">
            <div>
              <h1 className="text-xl font-semibold">{navItems.find(n => n.id === activeScreen)?.label ?? 'Dashboard'}</h1>
              <p className="text-sm text-muted-foreground mt-0.5">{screenDescriptions[activeScreen]}</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-sm text-muted-foreground">Sample Data</span>
              <button onClick={() => setShowSample(!showSample)} className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${showSample ? 'bg-primary' : 'bg-muted'}`}>
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${showSample ? 'translate-x-5' : ''}`} />
              </button>
            </label>
          </header>

          <div className="flex-1 overflow-y-auto p-6">

            {/* ════════ DASHBOARD ════════ */}
            {activeScreen === 'dashboard' && (
              <div className="space-y-6 max-w-7xl mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Candidates', value: stageCounts.sourced, icon: FiUsers, grad: 'from-emerald-500 to-teal-600' },
                    { label: 'Matched', value: stageCounts.matched, icon: FiTarget, grad: 'from-blue-500 to-indigo-600' },
                    { label: 'Evaluated', value: stageCounts.evaluated, icon: FiMessageSquare, grad: 'from-purple-500 to-violet-600' },
                    { label: 'Offers Made', value: stageCounts.offered, icon: FiFileText, grad: 'from-amber-500 to-orange-600' },
                  ].map((m, i) => (
                    <div key={i} className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 hover:shadow-lg transition-shadow duration-300">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm text-muted-foreground font-medium">{m.label}</span>
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${m.grad} flex items-center justify-center`}>
                          <m.icon className="w-5 h-5 text-white" />
                        </div>
                      </div>
                      <p className="text-3xl font-bold">{m.value}</p>
                    </div>
                  ))}
                </div>

                {/* Pipeline Funnel */}
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Pipeline Funnel</h2>
                  <div className="flex items-end gap-2 overflow-x-auto pb-2">
                    {[
                      { stage: 'Sourced', count: stageCounts.sourced, screen: 'sourcing' as ScreenId },
                      { stage: 'Matched', count: stageCounts.matched, screen: 'matching' as ScreenId },
                      { stage: 'Evaluated', count: stageCounts.evaluated, screen: 'evaluation' as ScreenId },
                      { stage: 'Scheduled', count: stageCounts.scheduled, screen: 'scheduling' as ScreenId },
                      { stage: 'Analyzed', count: stageCounts.analyzed, screen: 'analysis' as ScreenId },
                      { stage: 'Compensation', count: stageCounts.compensated, screen: 'compensation' as ScreenId },
                      { stage: 'Offered', count: stageCounts.offered, screen: 'offer' as ScreenId },
                    ].map((s, i) => {
                      const maxC = Math.max(stageCounts.sourced, 1)
                      const h = Math.max(((s.count / maxC) * 160), 20)
                      return (
                        <button key={i} onClick={() => setActiveScreen(s.screen)} className="flex-1 min-w-[80px] flex flex-col items-center gap-2 group cursor-pointer">
                          <span className="text-lg font-bold">{s.count}</span>
                          <div className="w-full rounded-t-lg bg-gradient-to-t from-primary to-primary/60 group-hover:from-primary/80 transition-all duration-300" style={{ height: `${h}px` }} />
                          <span className="text-xs text-muted-foreground font-medium text-center">{s.stage}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { label: 'Source Candidates', icon: FiSearch, screen: 'sourcing' as ScreenId },
                      { label: 'Match & Rank', icon: FiTarget, screen: 'matching' as ScreenId },
                      { label: 'Schedule Interview', icon: FiCalendar, screen: 'scheduling' as ScreenId },
                      { label: 'Generate Offer', icon: FiFileText, screen: 'offer' as ScreenId },
                    ].map((a, i) => (
                      <button key={i} onClick={() => setActiveScreen(a.screen)} className="flex items-center gap-3 p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-secondary/50 transition-all duration-200 text-left group">
                        <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                          <a.icon className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{a.label}</p>
                          <p className="text-xs text-muted-foreground">Go to stage</p>
                        </div>
                        <FiArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      </button>
                    ))}
                  </div>
                </div>

                {stageCounts.sourced === 0 && (
                  <EmptyState icon={FiBriefcase} title="No Active Requisitions" description="Start by sourcing candidates for a new role. Click 'Sourcing' in the sidebar to begin your recruitment pipeline." />
                )}
              </div>
            )}

            {/* ════════ SOURCING ════════ */}
            {activeScreen === 'sourcing' && (
              <div className="space-y-6 max-w-7xl mx-auto">
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Job Description</h2>
                  <textarea value={jobDescription} onChange={e => setJobDescription(e.target.value)} placeholder="Paste or type the full job description here..." rows={6} className="w-full p-4 rounded-xl border border-border bg-background/50 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all placeholder:text-muted-foreground" />
                  <div className="mt-4">
                    <label className="text-sm font-medium mb-2 block">Key Skills</label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {skillTags.map(tag => (
                        <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                          {tag}
                          <button onClick={() => removeSkillTag(tag)} className="hover:text-red-500 transition-colors"><FiX className="w-3.5 h-3.5" /></button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input value={skillInput} onChange={e => setSkillInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSkillTag() } }} placeholder="Add a skill (press Enter)" className="flex-1 px-4 py-2 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                      <button onClick={addSkillTag} className="px-4 py-2 rounded-xl bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors">Add</button>
                    </div>
                  </div>
                  <button onClick={handleSourceCandidates} disabled={!jobDescription.trim() || loadingStates.sourcing} className="mt-4 px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/25 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
                    {loadingStates.sourcing ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiSearch className="w-4 h-4" />}
                    {loadingStates.sourcing ? 'Searching...' : 'Source Candidates'}
                  </button>
                </div>

                {errors.sourcing && <InlineError message={errors.sourcing} onRetry={handleSourceCandidates} />}

                {loadingStates.sourcing && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map(i => <CardSkeleton key={i} />)}
                  </div>
                )}

                {!loadingStates.sourcing && sourcedCandidates.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h2 className="text-lg font-semibold">{sourcingMeta?.total_found ?? sourcedCandidates.length} Candidates Found</h2>
                        {sourcingMeta?.search_query_used && <p className="text-sm text-muted-foreground">Query: {sourcingMeta.search_query_used}</p>}
                      </div>
                      <button onClick={() => { setActiveScreen('matching'); if (rankedCandidates.length === 0) handleMatchCandidates() }} className="px-4 py-2 rounded-xl bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors flex items-center gap-2">
                        Move to Matching <FiArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {sourcedCandidates.map((c, idx) => (
                        <div key={idx} className={`rounded-2xl border bg-card/80 backdrop-blur-sm p-5 hover:shadow-lg transition-all duration-300 cursor-pointer ${c.selected ? 'border-primary shadow-md shadow-primary/10' : 'border-border'}`} onClick={() => toggleSourced(idx)}>
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${c.selected ? 'border-primary bg-primary' : 'border-border'}`}>
                                {c.selected && <FiCheck className="w-3 h-3 text-white" />}
                              </div>
                              <div>
                                <h3 className="font-semibold text-base">{c.name ?? 'Unknown'}</h3>
                                <p className="text-sm text-muted-foreground">{c.current_role ?? ''}{c.company ? ` at ${c.company}` : ''}</p>
                              </div>
                            </div>
                            <ScoreBadge score={c.relevance_score ?? 0} size="sm" />
                          </div>
                          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-3">
                            {c.location && <span className="flex items-center gap-1"><FiMapPin className="w-3 h-3" />{c.location}</span>}
                            {c.experience_years !== undefined && <span className="flex items-center gap-1"><FiBriefcase className="w-3 h-3" />{c.experience_years} yrs</span>}
                            {c.platform_source && <span className="flex items-center gap-1"><FiLink className="w-3 h-3" />{c.platform_source}</span>}
                          </div>
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {Array.isArray(c.key_skills) && c.key_skills.slice(0, 5).map((s, si) => (
                              <span key={si} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">{s}</span>
                            ))}
                            {Array.isArray(c.key_skills) && c.key_skills.length > 5 && <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs">+{c.key_skills.length - 5}</span>}
                          </div>
                          {c.summary && <p className="text-sm text-muted-foreground line-clamp-2">{c.summary}</p>}
                          {c.profile_url && (
                            <a href={c.profile_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs text-primary mt-2 hover:underline">
                              <FiExternalLink className="w-3 h-3" /> View Profile
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!loadingStates.sourcing && sourcedCandidates.length === 0 && !errors.sourcing && (
                  <EmptyState icon={FiSearch} title="No Candidates Yet" description="Enter a job description and required skills above, then click 'Source Candidates' to discover matching profiles across platforms." />
                )}
              </div>
            )}

            {/* ════════ MATCHING ════════ */}
            {activeScreen === 'matching' && (
              <div className="space-y-6 max-w-7xl mx-auto">
                {sourcedCandidates.length > 0 && rankedCandidates.length === 0 && !loadingStates.matching && (
                  <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6 flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">Ready to Match</h2>
                      <p className="text-sm text-muted-foreground">{sourcedCandidates.length} sourced candidates available</p>
                    </div>
                    <button onClick={handleMatchCandidates} disabled={loadingStates.matching} className="px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/25 hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-2">
                      <FiTarget className="w-4 h-4" /> Match & Rank
                    </button>
                  </div>
                )}

                {errors.matching && <InlineError message={errors.matching} onRetry={handleMatchCandidates} />}
                {loadingStates.matching && <div className="space-y-3">{[1, 2, 3].map(i => <CardSkeleton key={i} />)}</div>}

                {Array.isArray(matchingMeta?.job_requirements_analyzed) && matchingMeta.job_requirements_analyzed.length > 0 && (
                  <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                    <h3 className="text-sm font-semibold mb-2">Requirements Analyzed</h3>
                    <div className="flex flex-wrap gap-2">
                      {matchingMeta.job_requirements_analyzed.map((r, i) => (
                        <span key={i} className="px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">{r}</span>
                      ))}
                    </div>
                    {matchingMeta?.total_evaluated !== undefined && <p className="text-xs text-muted-foreground mt-2">{matchingMeta.total_evaluated} candidates evaluated</p>}
                  </div>
                )}

                {!loadingStates.matching && rankedCandidates.length > 0 && (
                  <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-border flex items-center justify-between flex-wrap gap-3">
                      <h2 className="text-lg font-semibold">Ranked Candidates</h2>
                      <button onClick={() => setActiveScreen('evaluation')} className="px-4 py-2 rounded-xl bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors flex items-center gap-2">
                        Move to Evaluation <FiArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="divide-y divide-border">
                      {rankedCandidates.map((c, idx) => (
                        <div key={idx}>
                          <div className="flex items-center gap-4 px-6 py-4 hover:bg-secondary/30 transition-colors cursor-pointer" onClick={() => setExpandedRank(expandedRank === idx ? null : idx)}>
                            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${c.selected ? 'border-primary bg-primary' : 'border-border'}`} onClick={e => { e.stopPropagation(); toggleRanked(idx) }}>
                              {c.selected && <FiCheck className="w-3 h-3 text-white" />}
                            </div>
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <span className="text-sm font-bold text-primary">#{c.rank ?? idx + 1}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-sm">{c.name ?? 'Unknown'}</h3>
                              <p className="text-xs text-muted-foreground truncate">{c.experience_summary ?? ''}</p>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <ScoreBadge score={c.match_score ?? 0} />
                              <div className="hidden md:flex flex-wrap gap-1 max-w-[200px]">
                                {Array.isArray(c.matching_skills) && c.matching_skills.slice(0, 3).map((s, si) => (
                                  <span key={si} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs">{s}</span>
                                ))}
                              </div>
                              {expandedRank === idx ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
                            </div>
                          </div>
                          {expandedRank === idx && (
                            <div className="px-6 pb-4 pl-20 space-y-3 bg-secondary/10">
                              <div className="flex flex-wrap gap-1 md:hidden">
                                {Array.isArray(c.matching_skills) && c.matching_skills.map((s, si) => (
                                  <span key={si} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs">{s}</span>
                                ))}
                              </div>
                              {c.rationale && <div><p className="text-xs font-semibold text-muted-foreground mb-1">Rationale</p><p className="text-sm">{c.rationale}</p></div>}
                              {Array.isArray(c.gaps) && c.gaps.length > 0 && (
                                <div><p className="text-xs font-semibold text-muted-foreground mb-1">Skill Gaps</p><div className="flex flex-wrap gap-1.5">{c.gaps.map((g, gi) => <span key={gi} className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-xs">{g}</span>)}</div></div>
                              )}
                              {c.experience_summary && <div><p className="text-xs font-semibold text-muted-foreground mb-1">Experience</p><p className="text-sm">{c.experience_summary}</p></div>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!loadingStates.matching && rankedCandidates.length === 0 && sourcedCandidates.length === 0 && !errors.matching && (
                  <EmptyState icon={FiTarget} title="No Candidates to Match" description="Source candidates first in the Sourcing tab, then return here to rank them against your job requirements." />
                )}
              </div>
            )}

            {/* ════════ EVALUATION ════════ */}
            {activeScreen === 'evaluation' && (
              <div className="space-y-6 max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" style={{ minHeight: '600px' }}>
                  {/* Chat Panel */}
                  <div className="lg:col-span-2 flex flex-col rounded-2xl border border-border bg-card/80 backdrop-blur-sm overflow-hidden" style={{ height: '600px' }}>
                    <div className="px-5 py-4 border-b border-border flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-3">
                        <FiMessageSquare className="w-5 h-5 text-primary" />
                        <div>
                          <h2 className="font-semibold text-sm">Screening Chat</h2>
                          <p className="text-xs text-muted-foreground">AI-powered candidate evaluation</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input value={evalCandidateName} onChange={e => setEvalCandidateName(e.target.value)} placeholder="Candidate name" className="px-3 py-1.5 rounded-lg border border-border bg-background/50 text-sm w-40 focus:outline-none focus:ring-2 focus:ring-primary/30" />
                        <button onClick={handleStartScreening} disabled={!evalCandidateName || loadingStates.evaluation} className="px-4 py-1.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                          Start Screening
                        </button>
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-5 space-y-4">
                      {evalMessages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full text-center">
                          <FiMessageSquare className="w-12 h-12 text-muted-foreground/30 mb-3" />
                          <p className="text-sm text-muted-foreground max-w-xs">Enter a candidate name and click &quot;Start Screening&quot; to begin the AI-powered evaluation.</p>
                        </div>
                      )}
                      {evalMessages.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-primary text-white rounded-br-md' : 'bg-secondary text-secondary-foreground rounded-bl-md'}`}>
                            {renderMarkdown(msg.content)}
                          </div>
                        </div>
                      ))}
                      {loadingStates.evaluation && (
                        <div className="flex justify-start">
                          <div className="bg-secondary rounded-2xl rounded-bl-md p-3 flex items-center gap-2">
                            <FiRefreshCw className="w-4 h-4 animate-spin text-primary" />
                            <span className="text-sm text-muted-foreground">Thinking...</span>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    <div className="px-5 py-3 border-t border-border">
                      {errors.evaluation && <p className="text-xs text-red-600 mb-2">{errors.evaluation}</p>}
                      <div className="flex gap-2">
                        <input value={evalInput} onChange={e => setEvalInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEvalChat(evalInput) } }} placeholder="Type your response..." className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                        <button onClick={() => handleEvalChat(evalInput)} disabled={!evalInput.trim() || loadingStates.evaluation} className="px-4 py-2.5 rounded-xl bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-50">
                          <FiSend className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Score Sidebar */}
                  <div className="space-y-4 overflow-y-auto" style={{ maxHeight: '600px' }}>
                    {evalResult ? (
                      <>
                        <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold">Evaluation Report</h3>
                            <RatingBadge rating={evalResult?.suitability_rating ?? ''} />
                          </div>
                          <div className="text-center mb-4">
                            <p className="text-sm text-muted-foreground mb-1">{evalResult?.candidate_name ?? ''}</p>
                            <ScoreBadge score={evalResult?.overall_score ?? 0} size="lg" />
                          </div>
                        </div>
                        <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 space-y-3">
                          <h3 className="font-semibold text-sm">Competency Scores</h3>
                          {Array.isArray(evalResult?.competency_scores) && evalResult.competency_scores.map((cs, i) => (
                            <CompetencyBar key={i} competency={cs.competency} score={cs.score} notes={cs.notes} />
                          ))}
                        </div>
                        <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 space-y-2">
                          <h3 className="font-semibold text-sm">Strengths</h3>
                          {Array.isArray(evalResult?.strengths) && evalResult.strengths.map((s, i) => (
                            <div key={i} className="flex items-start gap-2 text-sm"><FiCheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" /><span>{s}</span></div>
                          ))}
                          <h3 className="font-semibold text-sm mt-3">Concerns</h3>
                          {Array.isArray(evalResult?.concerns) && evalResult.concerns.map((c, i) => (
                            <div key={i} className="flex items-start gap-2 text-sm"><FiAlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" /><span>{c}</span></div>
                          ))}
                        </div>
                        {evalResult?.summary && (
                          <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                            <h3 className="font-semibold text-sm mb-2">Summary</h3>
                            {renderMarkdown(evalResult.summary)}
                          </div>
                        )}
                        {Array.isArray(evalResult?.questions_asked) && evalResult.questions_asked.length > 0 && (
                          <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 space-y-3">
                            <h3 className="font-semibold text-sm">Questions Asked</h3>
                            {evalResult.questions_asked.map((q, i) => (
                              <div key={i} className="text-sm space-y-1">
                                <p className="font-medium">Q{i + 1}: {q.question}</p>
                                <p className="text-xs text-muted-foreground">Expected: {q.expected_answer_summary}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <EmptyState icon={FiBarChart2} title="No Evaluation Yet" description="Complete a screening session to see the evaluation report here." />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ════════ SCHEDULING ════════ */}
            {activeScreen === 'scheduling' && (
              <div className="space-y-6 max-w-4xl mx-auto">
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Schedule Interview</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Candidate Email *</label>
                      <input type="email" value={schedForm.candidateEmail} onChange={e => setSchedForm(prev => ({ ...prev, candidateEmail: e.target.value }))} placeholder="candidate@email.com" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Interviewer Email *</label>
                      <input type="email" value={schedForm.interviewerEmail} onChange={e => setSchedForm(prev => ({ ...prev, interviewerEmail: e.target.value }))} placeholder="interviewer@company.com" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Preferred Date Range</label>
                      <input value={schedForm.dateRange} onChange={e => setSchedForm(prev => ({ ...prev, dateRange: e.target.value }))} placeholder="e.g. March 10-14, 2025" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Duration (minutes)</label>
                      <select value={schedForm.duration} onChange={e => setSchedForm(prev => ({ ...prev, duration: e.target.value }))} className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                        <option value="30">30 minutes</option>
                        <option value="45">45 minutes</option>
                        <option value="60">60 minutes</option>
                        <option value="90">90 minutes</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium mb-1.5 block">Preferred Time Slot</label>
                      <input value={schedForm.preferredTime} onChange={e => setSchedForm(prev => ({ ...prev, preferredTime: e.target.value }))} placeholder="e.g. Morning (9am-12pm), Afternoon (1pm-5pm)" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                  </div>
                  <button onClick={handleScheduleInterview} disabled={!schedForm.candidateEmail || !schedForm.interviewerEmail || loadingStates.scheduling} className="mt-5 px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/25 hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
                    {loadingStates.scheduling ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiCalendar className="w-4 h-4" />}
                    {loadingStates.scheduling ? 'Scheduling...' : 'Schedule Interview'}
                  </button>
                </div>

                {errors.scheduling && <InlineError message={errors.scheduling} onRetry={handleScheduleInterview} />}
                {loadingStates.scheduling && <CardSkeleton />}

                {scheduleResult && !loadingStates.scheduling && (
                  <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                        <FiCheckCircle className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">Interview Scheduled</h3>
                        <p className="text-sm text-muted-foreground">{scheduleResult?.status ?? 'Confirmed'}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      {scheduleResult?.scheduled_time && <div className="flex items-center gap-2"><FiClock className="w-4 h-4 text-muted-foreground" /><span>{scheduleResult.scheduled_time}</span></div>}
                      {scheduleResult?.meeting_link && <div className="flex items-center gap-2"><FiLink className="w-4 h-4 text-muted-foreground" /><a href={scheduleResult.meeting_link} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate">{scheduleResult.meeting_link}</a></div>}
                      {scheduleResult?.calendar_event_id && <div className="flex items-center gap-2"><FiCalendar className="w-4 h-4 text-muted-foreground" /><span>Event: {scheduleResult.calendar_event_id}</span></div>}
                      {scheduleResult?.confirmation_sent !== undefined && <div className="flex items-center gap-2"><FiMail className="w-4 h-4 text-muted-foreground" /><span>Confirmation: {scheduleResult.confirmation_sent ? 'Sent' : 'Pending'}</span></div>}
                    </div>
                    {Array.isArray(scheduleResult?.attendees) && scheduleResult.attendees.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-muted-foreground mb-2">Attendees</p>
                        <div className="flex flex-wrap gap-2">{scheduleResult.attendees.map((a, i) => <span key={i} className="px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs">{a}</span>)}</div>
                      </div>
                    )}
                    {scheduleResult?.message && <div className="mt-4 p-3 rounded-xl bg-secondary/50 text-sm">{renderMarkdown(scheduleResult.message)}</div>}
                  </div>
                )}

                {!scheduleResult && !loadingStates.scheduling && !errors.scheduling && (
                  <EmptyState icon={FiCalendar} title="No Interviews Scheduled" description="Fill in the candidate and interviewer details above to find available slots and create a calendar event with a Meet link." />
                )}
              </div>
            )}

            {/* ════════ ANALYSIS ════════ */}
            {activeScreen === 'analysis' && (
              <div className="space-y-6 max-w-5xl mx-auto">
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Interview Analysis</h2>
                  <div className="mb-4">
                    <label className="text-sm font-medium mb-1.5 block">Candidate Name</label>
                    <input value={analysisCandidateName} onChange={e => setAnalysisCandidateName(e.target.value)} placeholder="Enter candidate name" className="w-full max-w-sm px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Interview Notes / Transcript</label>
                    <textarea value={interviewNotes} onChange={e => setInterviewNotes(e.target.value)} placeholder="Paste the interview transcript or detailed notes here..." rows={10} className="w-full p-4 rounded-xl border border-border bg-background/50 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                  </div>
                  <button onClick={handleAnalyzeInterview} disabled={!interviewNotes.trim() || loadingStates.analysis} className="mt-4 px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/25 hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
                    {loadingStates.analysis ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiBarChart2 className="w-4 h-4" />}
                    {loadingStates.analysis ? 'Analyzing...' : 'Analyze Interview'}
                  </button>
                </div>

                {errors.analysis && <InlineError message={errors.analysis} onRetry={handleAnalyzeInterview} />}
                {loadingStates.analysis && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{[1, 2, 3, 4].map(i => <CardSkeleton key={i} />)}</div>}

                {analysisResult && !loadingStates.analysis && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6 flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="text-xl font-semibold">{analysisResult?.candidate_name ?? 'Candidate'}</h3>
                        <p className="text-sm text-muted-foreground">{analysisResult?.overall_rating ?? ''}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <ScoreBadge score={analysisResult?.overall_score ?? 0} size="lg" />
                        <RatingBadge rating={analysisResult?.recommendation ?? ''} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 space-y-3">
                        <h3 className="font-semibold text-sm">Competency Scores</h3>
                        {Array.isArray(analysisResult?.competency_scores) && analysisResult.competency_scores.map((cs, i) => (
                          <CompetencyBar key={i} competency={cs.competency} score={cs.score} notes={cs.notes} />
                        ))}
                      </div>
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 space-y-2">
                          <h3 className="font-semibold text-sm flex items-center gap-2"><FiCheckCircle className="w-4 h-4 text-emerald-500" /> Strengths</h3>
                          {Array.isArray(analysisResult?.strengths) && analysisResult.strengths.map((s, i) => <p key={i} className="text-sm ml-6">{s}</p>)}
                        </div>
                        <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5 space-y-2">
                          <h3 className="font-semibold text-sm flex items-center gap-2"><FiAlertTriangle className="w-4 h-4 text-amber-500" /> Weaknesses</h3>
                          {Array.isArray(analysisResult?.weaknesses) && analysisResult.weaknesses.map((w, i) => <p key={i} className="text-sm ml-6">{w}</p>)}
                        </div>
                      </div>
                    </div>
                    {Array.isArray(analysisResult?.red_flags) && analysisResult.red_flags.length > 0 && (
                      <div className="rounded-2xl border border-red-200 bg-red-50/80 backdrop-blur-sm p-5 space-y-2">
                        <h3 className="font-semibold text-sm flex items-center gap-2 text-red-800"><FiAlertCircle className="w-4 h-4" /> Red Flags</h3>
                        {analysisResult.red_flags.map((rf, i) => <div key={i} className="flex items-start gap-2 text-sm text-red-700"><FiXCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{rf}</span></div>)}
                      </div>
                    )}
                    {analysisResult?.summary && (
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-2">Summary</h3>
                        {renderMarkdown(analysisResult.summary)}
                      </div>
                    )}
                  </div>
                )}

                {!analysisResult && !loadingStates.analysis && !errors.analysis && (
                  <EmptyState icon={FiBarChart2} title="No Analysis Yet" description="Paste interview notes or a transcript above, then click 'Analyze Interview' to get a structured evaluation with scoring." />
                )}
              </div>
            )}

            {/* ════════ COMPENSATION ════════ */}
            {activeScreen === 'compensation' && (
              <div className="space-y-6 max-w-5xl mx-auto">
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Compensation Analysis</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Role Title *</label>
                      <input value={compForm.roleTitle} onChange={e => setCompForm(prev => ({ ...prev, roleTitle: e.target.value }))} placeholder="e.g. Senior Software Engineer" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Experience Level</label>
                      <input value={compForm.experienceLevel} onChange={e => setCompForm(prev => ({ ...prev, experienceLevel: e.target.value }))} placeholder="e.g. Senior (8 years)" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Location</label>
                      <input value={compForm.location} onChange={e => setCompForm(prev => ({ ...prev, location: e.target.value }))} placeholder="e.g. San Francisco, CA" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Candidate Expected Salary</label>
                      <input value={compForm.expectedSalary} onChange={e => setCompForm(prev => ({ ...prev, expectedSalary: e.target.value }))} placeholder="e.g. 170000" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Budget Min ($)</label>
                      <input type="number" value={compForm.budgetMin} onChange={e => setCompForm(prev => ({ ...prev, budgetMin: e.target.value }))} placeholder="100000" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Budget Max ($)</label>
                      <input type="number" value={compForm.budgetMax} onChange={e => setCompForm(prev => ({ ...prev, budgetMax: e.target.value }))} placeholder="180000" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                  </div>
                  <button onClick={handleGetCompensation} disabled={!compForm.roleTitle || loadingStates.compensation} className="mt-5 px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/25 hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
                    {loadingStates.compensation ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiDollarSign className="w-4 h-4" />}
                    {loadingStates.compensation ? 'Analyzing...' : 'Get Recommendation'}
                  </button>
                </div>

                {errors.compensation && <InlineError message={errors.compensation} onRetry={handleGetCompensation} />}
                {loadingStates.compensation && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{[1, 2, 3, 4].map(i => <CardSkeleton key={i} />)}</div>}

                {compensationResult && !loadingStates.compensation && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-4 flex items-center gap-2"><FiTrendingUp className="w-4 h-4 text-primary" /> Recommended Salary Range</h3>
                        <div className="flex justify-between items-end mb-2">
                          <div className="text-center"><p className="text-xs text-muted-foreground">Min</p><p className="text-lg font-bold">{fmtCurrency(compensationResult?.recommended_salary?.min)}</p></div>
                          <div className="text-center"><p className="text-xs text-muted-foreground">Mid</p><p className="text-2xl font-bold text-primary">{fmtCurrency(compensationResult?.recommended_salary?.mid)}</p></div>
                          <div className="text-center"><p className="text-xs text-muted-foreground">Max</p><p className="text-lg font-bold">{fmtCurrency(compensationResult?.recommended_salary?.max)}</p></div>
                        </div>
                        <div className="w-full bg-muted rounded-full h-3 mt-3">
                          <div className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-3 rounded-full" style={{ width: '100%' }} />
                        </div>
                        {compensationResult?.candidate_position && <p className="text-xs text-muted-foreground mt-2">Position: {compensationResult.candidate_position}</p>}
                      </div>
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-4 flex items-center gap-2"><FiBarChart2 className="w-4 h-4 text-blue-500" /> Market Benchmark</h3>
                        <div className="space-y-3">
                          <div className="flex justify-between items-center text-sm"><span className="text-muted-foreground">25th Percentile</span><span className="font-semibold">{fmtCurrency(compensationResult?.market_benchmark?.percentile_25)}</span></div>
                          <div className="flex justify-between items-center text-sm"><span className="text-muted-foreground">Median</span><span className="font-bold text-primary">{fmtCurrency(compensationResult?.market_benchmark?.median)}</span></div>
                          <div className="flex justify-between items-center text-sm"><span className="text-muted-foreground">75th Percentile</span><span className="font-semibold">{fmtCurrency(compensationResult?.market_benchmark?.percentile_75)}</span></div>
                        </div>
                      </div>
                    </div>

                    {Array.isArray(compensationResult?.negotiation_talking_points) && compensationResult.negotiation_talking_points.length > 0 && (
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-3">Negotiation Talking Points</h3>
                        <div className="space-y-2">
                          {compensationResult.negotiation_talking_points.map((tp, i) => (
                            <div key={i} className="flex items-start gap-2 text-sm">
                              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                              <span>{tp}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {Array.isArray(compensationResult?.counter_offer_strategies) && compensationResult.counter_offer_strategies.length > 0 && (
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-3">Counter-Offer Strategies</h3>
                        <div className="space-y-4">
                          {compensationResult.counter_offer_strategies.map((cs, i) => (
                            <div key={i} className="p-4 rounded-xl bg-secondary/50 space-y-2">
                              <p className="font-medium text-sm">{cs.scenario ?? ''}</p>
                              <p className="text-sm text-muted-foreground"><strong>Strategy:</strong> {cs.strategy ?? ''}</p>
                              <p className="text-sm text-muted-foreground"><strong>Response:</strong> {cs.suggested_response ?? ''}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {compensationResult?.budget_analysis && (
                      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-2">Budget Analysis</h3>
                        {renderMarkdown(compensationResult.budget_analysis)}
                      </div>
                    )}

                    {compensationResult?.recommendation_summary && (
                      <div className="rounded-2xl border border-primary/20 bg-primary/5 backdrop-blur-sm p-5">
                        <h3 className="font-semibold text-sm mb-2 flex items-center gap-2"><HiSparkles className="w-4 h-4 text-primary" /> Recommendation</h3>
                        {renderMarkdown(compensationResult.recommendation_summary)}
                      </div>
                    )}
                  </div>
                )}

                {!compensationResult && !loadingStates.compensation && !errors.compensation && (
                  <EmptyState icon={FiDollarSign} title="No Compensation Analysis Yet" description="Enter the role details and budget constraints above to receive market-based salary recommendations and negotiation strategies." />
                )}
              </div>
            )}

            {/* ════════ OFFER ════════ */}
            {activeScreen === 'offer' && (
              <div className="space-y-6 max-w-5xl mx-auto">
                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                  <h2 className="text-lg font-semibold mb-4">Generate Offer Letter</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Candidate Name *</label>
                      <input value={offerForm.candidateName} onChange={e => setOfferForm(prev => ({ ...prev, candidateName: e.target.value }))} placeholder="Full name" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Role *</label>
                      <input value={offerForm.role} onChange={e => setOfferForm(prev => ({ ...prev, role: e.target.value }))} placeholder="e.g. Senior Software Engineer" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Salary</label>
                      <input value={offerForm.salary} onChange={e => setOfferForm(prev => ({ ...prev, salary: e.target.value }))} placeholder="e.g. $155,000/year" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Start Date</label>
                      <input type="date" value={offerForm.startDate} onChange={e => setOfferForm(prev => ({ ...prev, startDate: e.target.value }))} className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Reporting Manager</label>
                      <input value={offerForm.reportingManager} onChange={e => setOfferForm(prev => ({ ...prev, reportingManager: e.target.value }))} placeholder="Manager name" className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1.5 block">Benefits Summary</label>
                      <input value={offerForm.benefits} onChange={e => setOfferForm(prev => ({ ...prev, benefits: e.target.value }))} placeholder="Health, 401k, PTO..." className="w-full px-4 py-2.5 rounded-xl border border-border bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground" />
                    </div>
                  </div>
                  <button onClick={handleGenerateOffer} disabled={!offerForm.candidateName || !offerForm.role || loadingStates.offer} className="mt-5 px-6 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/25 hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
                    {loadingStates.offer ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiFileText className="w-4 h-4" />}
                    {loadingStates.offer ? 'Generating...' : 'Generate Offer Letter'}
                  </button>
                </div>

                {errors.offer && <InlineError message={errors.offer} onRetry={handleGenerateOffer} />}
                {loadingStates.offer && <CardSkeleton />}

                {offerResult && !loadingStates.offer && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-6">
                      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                        <div>
                          <h3 className="text-lg font-semibold">Offer Letter</h3>
                          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground flex-wrap">
                            {offerResult?.candidate_name && <span>{offerResult.candidate_name}</span>}
                            {offerResult?.role_title && <><span className="text-border">|</span><span>{offerResult.role_title}</span></>}
                            {offerResult?.salary && <><span className="text-border">|</span><span>{offerResult.salary}</span></>}
                            {offerResult?.start_date && <><span className="text-border">|</span><span>Start: {offerResult.start_date}</span></>}
                          </div>
                        </div>
                        {offerResult?.status && <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">{offerResult.status}</span>}
                      </div>
                      {offerResult?.offer_letter_content && (
                        <div className="p-5 rounded-xl bg-white border border-border max-h-[500px] overflow-y-auto">
                          {renderMarkdown(offerResult.offer_letter_content)}
                        </div>
                      )}
                      {offerPdfUrl && (
                        <div className="mt-4 flex items-center gap-3">
                          <a href={offerPdfUrl} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors flex items-center gap-2 shadow-md shadow-primary/25">
                            <FiDownload className="w-4 h-4" /> Download PDF
                          </a>
                          <span className="text-xs text-muted-foreground">PDF generated successfully</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!offerResult && !loadingStates.offer && !errors.offer && (
                  <EmptyState icon={FiFileText} title="No Offer Letter Yet" description="Fill in the offer details above and click 'Generate Offer Letter' to create a professional, downloadable offer letter." />
                )}
              </div>
            )}

          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}

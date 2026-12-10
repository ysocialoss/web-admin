import { moderationPath } from './moderationRoutes'
import { useAdminOverview } from './adminApi'
import { useQueueCounts } from './useQueueCounts'
import { activeNavId, sectionIdForPath, visibleGroups } from './navigation'
import { isPaletteShortcut } from './palette'
import { AdminConnection } from './AdminConnection'
import { useAdminSession } from './useAdminSession'
import { Suspense, lazy, startTransition, useCallback, useEffect, useRef, useState } from 'react'
import {
  Alignment,
  Button,
  Card,
  Classes,
  Navbar,
} from '@blueprintjs/core'
import Overview, { OverviewLoading } from './Overview'
import { LoadingRows, LoadingStatus } from './LoadingState'
import PageBoundary from './PageBoundary'
import Sidebar from './Sidebar'
import { Pages, ensureSection, prefetchIdle, prefetchSection } from './pages'
import GroundDialogHost from './GroundDialog'
import type { ModerationTarget } from './Moderation'

const paletteModule = () => import('./CommandPalette')
const CommandPalette = lazy(paletteModule)
const loadPalette = () => { void paletteModule() }
const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

function ConnectedApp({ onSignOut, onAccessLost, signingOut }: { onSignOut: () => void; onAccessLost: () => void; signingOut: boolean }) {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [location, setLocation] = useState(() => window.location.pathname + window.location.search)
  const [pathname] = location.split('?')
  const [notice, setNotice] = useState('')
  const [reportRevision, setReportRevision] = useState(0)
  const queues = useQueueCounts(onAccessLost, reportRevision)
  const sectionId = sectionIdForPath(pathname)
  const activeNav = activeNavId(pathname)
  const groups = visibleGroups(queues.role)
  const [navOpen, setNavOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ysocial-admin-nav-collapsed') === '1'
    } catch {
      return false
    }
  })
  const overview = useAdminOverview(sectionId === 'overview' ? null : '', onAccessLost)
  const contentType = /^\/moderation\/(post|reply)\/?$/.exec(pathname)?.[1] ?? 'all'
  const isDetail = /^\/moderation\/(user|post)\/[^/]+\/?$/i.test(pathname)
  const previous: unknown = window.history.state?.returnTrail
  const returnTrail = Array.isArray(previous)
    ? previous.filter((path): path is string => typeof path === 'string' && /^\/(?!\/|\\)/.test(path))
    : []
  const returnTo = returnTrail.at(0)

  const navigation = useRef(0)
  const [navigating, setNavigating] = useState(false)

  function show(path: string) {
    const token = ++navigation.current
    const pending = ensureSection(sectionIdForPath(path.split('?')[0]))
    const apply = () => {
      if (token !== navigation.current) return
      setNavigating(false)
      startTransition(() => setLocation(path))
    }
    if (!pending) return apply()
    setNavigating(true)
    pending.then(apply, apply)
  }

  function navigate(path: string, keepCurrentAsParent = false) {
    const [nextPath] = path.split('?')
    const current = window.location.pathname + window.location.search
    if (current !== path) {
      const openingDetail = /^\/moderation\/(user|post)\/[^/]+\/?$/i.test(nextPath)
      const trail = path === returnTo ? returnTrail.slice(1)
        : keepCurrentAsParent || !isDetail ? [current, ...returnTrail] : returnTrail
      window.history.pushState(openingDetail ? { returnTrail: trail } : null, '', path)
    }
    show(path)
    setNavOpen(false)
    setNotice('')
  }

  useEffect(() => {
    try {
      localStorage.setItem('ysocial-admin-nav-collapsed', collapsed ? '1' : '0')
    } catch {
      return
    }
  }, [collapsed])

  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  })
  const navigateStable = useCallback((path: string) => navigateRef.current(path), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isPaletteShortcut(event)) return
      event.preventDefault()
      loadPalette()
      setPaletteOpen(open => !open)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!navOpen) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [navOpen])

  useEffect(() => prefetchIdle(), [])

  useEffect(() => {
    const handlePopState = () => { show(window.location.pathname + window.location.search); setNotice('') }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])
  function openResult(target: ModerationTarget) {
    navigate(moderationPath(target))
  }
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const savedTheme = localStorage.getItem('ysocial-admin-theme')
      if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme === 'dark'
    } catch {
      // Use the system preference when browser storage is unavailable.
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.body.classList.toggle(Classes.DARK, darkMode)
    document.body.style.backgroundColor = 'var(--bp-surface-background-color-default-rest)'
    try {
      localStorage.setItem('ysocial-admin-theme', darkMode ? 'dark' : 'light')
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }, [darkMode])

  return (
    <>
      <GroundDialogHost />
      {paletteOpen && <Suspense fallback={null}>
        <CommandPalette isOpen role={queues.role} onClose={() => setPaletteOpen(false)} onNavigate={navigate}
          onOpenResult={openResult} onAccessLost={onAccessLost} />
      </Suspense>}
      <Navbar className="admin-navbar" aria-label="Moderation toolbar">
        <Navbar.Group>
          <Button className="admin-menu-toggle" variant="minimal" icon={navOpen ? 'cross' : 'menu'}
            aria-label={navOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={navOpen} aria-controls="admin-nav"
            onClick={() => setNavOpen(value => !value)} />
          <Navbar.Heading>
            <img src="/logo.png" width="85" height="32" alt="Ysocial" />
          </Navbar.Heading>
        </Navbar.Group>
        <Navbar.Group align={Alignment.RIGHT}>
          <Button className="admin-search-trigger" variant="outlined" icon="search" aria-label="Search pages, users and posts"
            aria-haspopup="dialog" onClick={() => setPaletteOpen(true)} onMouseEnter={loadPalette} onFocus={loadPalette} onTouchStart={loadPalette}>
            <span className="admin-search-label">Search or jump to</span>
            <kbd className="admin-search-key">{shortcutLabel}</kbd>
          </Button>
          <Button
            variant="minimal"
            icon={darkMode ? 'moon' : 'flash'}
            aria-label="Dark mode"
            aria-pressed={darkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setDarkMode((enabled) => !enabled)}
          />
          <Button variant="minimal" icon="log-out" aria-label="Sign out" onClick={onSignOut} loading={signingOut}>Sign out</Button>
        </Navbar.Group>
      </Navbar>
      <div className={'admin-workspace' + (collapsed ? ' is-collapsed' : '')}>
      <Sidebar groups={groups} activeId={activeNav} pathname={pathname} counts={queues.counts} collapsed={collapsed} open={navOpen}
        onNavigate={navigateStable} onIntent={prefetchSection} onToggleCollapsed={() => setCollapsed(value => !value)} />
      {navOpen && <div className="admin-nav-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <main className="admin-main" aria-busy={navigating}>
      <PageBoundary key={pathname}>
      <Suspense fallback={<section className="overview"><LoadingStatus label="Loading…" /><LoadingRows rows={5} /></section>}>
        {sectionId === 'overview' && (overview.loading
          ? <OverviewLoading />
          : overview.error
            ? <section className="overview">
                <header className="overview-heading"><h1 className={Classes.HEADING}>Overview</h1></header>
                <Card><p role="alert">{overview.error}</p><Button onClick={overview.refresh}>Retry</Button></Card>
              </section>
            : <Overview data={overview.data} queues={queues} onOpenModeration={openResult} onNavigate={navigate} onRefresh={overview.refresh} onAccessLost={onAccessLost} />)}
        {sectionId === 'users' && <Pages.Users onAccessLost={onAccessLost} onOpenUser={id => navigate('/moderation/user/' + id)} />}
        {sectionId === 'waitlist' && <Pages.Waitlist onAccessLost={onAccessLost} onOpenUser={id => navigate('/moderation/user/' + id)} />}
        {sectionId === 'reports' && <Pages.Reports pathname={pathname} onNavigate={navigate} onAccessLost={onAccessLost}
          onChanged={() => setReportRevision(value => value + 1)}
          onOpenUser={id => navigate('/moderation/user/' + id, true)} onOpenPost={id => navigate('/moderation/post/' + id, true)} />}
        {sectionId === 'appeals' && <Pages.Appeals onAccessLost={onAccessLost} onOpenUser={id => navigate('/moderation/user/' + id)} />}
        {sectionId === 'safety' && <Pages.Safety onAccessLost={onAccessLost} />}
        {sectionId === 'contact' && <Pages.Contact onAccessLost={onAccessLost} />}
        {sectionId === 'features' && <Pages.Features pathname={pathname} onNavigate={navigate} onAccessLost={onAccessLost} />}
        {sectionId === 'flags' && <Pages.Flags onAccessLost={onAccessLost} onOpenUser={id => navigate('/moderation/user/' + id)} />}
        {sectionId === 'system' && <Pages.System onAccessLost={onAccessLost} />}
        {sectionId === 'voice-chats' && <Pages.VoiceChats onAccessLost={onAccessLost}
          onOpenUser={id => navigate('/moderation/user/' + id)} onOpenPost={id => navigate('/moderation/post/' + id)} />}
        {sectionId === 'changelog' && <Pages.Changelog onAccessLost={onAccessLost} />}
        {sectionId === 'payments' && <Pages.Payments onAccessLost={onAccessLost} />}
        {sectionId === 'activity' && <Pages.Activity onAccessLost={onAccessLost}
          onOpenUser={id => navigate('/moderation/user/' + id)} onOpenPost={id => navigate('/moderation/post/' + id)} />}
        {sectionId === 'moderation' && (isDetail
          ? <Pages.Moderation key={location} onAccessLost={onAccessLost} pathname={pathname} onNavigate={navigate}
              returnTo={returnTo} navigationNotice={notice}
              onOpenProfilePost={id => navigate('/moderation/post/' + id, true)}
              onRemoved={() => {
                const profileReturn = returnTo && /^\/moderation\/user\/[0-9a-f-]+\/?(?:\?|$)/i.test(returnTo)
                const listReturn = returnTo && /^\/moderation(?:\/(?:post|reply))?(?:\?|$)/.test(returnTo)
                navigate(profileReturn || listReturn ? returnTo : '/moderation')
                setNotice('Content removed.')
              }} />
          : <Pages.ContentReview key={location} type={contentType} onAccessLost={onAccessLost} notice={notice}
              onType={type => {
                const params = new URLSearchParams(window.location.search)
                params.delete('page')
                const next = type === 'all' ? '/moderation' : '/moderation/' + type
                navigate(params.size ? next + '?' + params : next)
              }}
              onOpenPost={id => navigate('/moderation/post/' + id)}
              onOpenUser={id => navigate('/moderation/user/' + id)} />)}
      </Suspense>
      </PageBoundary>
      </main>
      </div>
    </>
  )
}

export default function App() {
  const auth = useAdminSession()
  return auth.status === 'allowed'
    ? <>
        {auth.error && <Card role="alert">{auth.error}</Card>}
        <ConnectedApp onSignOut={auth.signOut} onAccessLost={auth.refresh} signingOut={auth.signingOut} />
      </>
    : <AdminConnection {...auth} />
}

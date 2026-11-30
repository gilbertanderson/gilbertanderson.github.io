import React, { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Loading } from '@/components/ui';

// Route-level code splitting: each screen is its own chunk.
const Auth = lazy(() => import('@/screens/Auth'));
const Onboarding = lazy(() => import('@/screens/Onboarding'));
const Home = lazy(() => import('@/screens/Home'));
const Discover = lazy(() => import('@/screens/Discover'));
const Create = lazy(() => import('@/screens/Create'));
const Tickets = lazy(() => import('@/screens/Tickets'));
const TicketView = lazy(() => import('@/screens/TicketView'));
const PostDetail = lazy(() => import('@/screens/PostDetail'));
const ClubPage = lazy(() => import('@/screens/ClubPage'));
const ClubEditor = lazy(() => import('@/screens/ClubEditor'));
const EventDetail = lazy(() => import('@/screens/EventDetail'));
const EventEditor = lazy(() => import('@/screens/EventEditor'));
const Messages = lazy(() => import('@/screens/Messages'));
const ChatThread = lazy(() => import('@/screens/ChatThread'));
const Profile = lazy(() => import('@/screens/Profile'));
const PersonProfile = lazy(() => import('@/screens/PersonProfile'));
const EditProfile = lazy(() => import('@/screens/EditProfile'));
const Appearance = lazy(() => import('@/screens/Appearance'));

const FullScreen = <div className="app"><Loading /></div>;

/** Start each new screen at the top and give it a sensible document title. */
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { isAuthenticated, onboarded, loading } = useAuth();

  if (loading) return FullScreen;

  if (!isAuthenticated) {
    return (
      <Suspense fallback={FullScreen}>
        <Routes>
          <Route path="/login" element={<Auth />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    );
  }

  if (!onboarded) {
    return (
      <Suspense fallback={FullScreen}>
        <Routes>
          <Route path="/welcome" element={<Onboarding />} />
          <Route path="*" element={<Navigate to="/welcome" replace />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <>
      <ScrollReset />
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/explore" element={<Navigate to="/discover?tab=clubs" replace />} />
          <Route path="/create" element={<Create />} />
          <Route path="/tickets" element={<Tickets />} />
          <Route path="/tickets/:eventId" element={<TicketView />} />
          <Route path="/posts/:id" element={<PostDetail />} />
          <Route path="/clubs/new" element={<ClubEditor />} />
          <Route path="/clubs/:id" element={<ClubPage />} />
          <Route path="/clubs/:id/edit" element={<ClubEditor />} />
          <Route path="/events" element={<Navigate to="/discover" replace />} />
          <Route path="/events/new" element={<EventEditor />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/messages/:threadId" element={<ChatThread />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/edit" element={<EditProfile />} />
          <Route path="/settings/appearance" element={<Appearance />} />
          <Route path="/people/:id" element={<PersonProfile />} />
        </Route>
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </>
  );
}

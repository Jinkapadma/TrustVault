import React, { useEffect, useRef, useState } from 'react';
import Navbar from '../components/Navbar';
import HomeSection from '../components/HomeSection';
import AboutSection from '../components/AboutSection';
import FeaturesSection from '../components/FeaturesSection';
import ContactSection from '../components/ContactSection';
import Footer from '../components/Footer';

const SECTION_MAP = [
  { id: 'home', targetId: 'home-section' },
  { id: 'about', targetId: 'about-section' },
  { id: 'features', targetId: 'features-section' },
  { id: 'contact', targetId: 'contact-section' },
];

export default function AuthLandingPage({ onAuthSuccess }) {
  const [activeMode, setActiveMode] = useState(null);
  const [activeSection, setActiveSection] = useState('home');
  const [visibleSections, setVisibleSections] = useState({
    home: true,
    about: false,
    features: false,
    contact: false,
  });

  const loginEmailRef = useRef(null);
  const registerNameRef = useRef(null);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setVisibleSections({
        home: true,
        about: true,
        features: true,
        contact: true,
      });
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const matched = SECTION_MAP.find((item) => item.targetId === entry.target.id);
          if (!matched) return;

          if (entry.isIntersecting) {
            setVisibleSections((prev) =>
              prev[matched.id] ? prev : { ...prev, [matched.id]: true }
            );
            if (entry.intersectionRatio >= 0.35) {
              setActiveSection(matched.id);
            }
          }
        });
      },
      {
        threshold: [0.15, 0.35, 0.6],
        rootMargin: '-64px 0px 0px 0px',
      }
    );

    SECTION_MAP.forEach(({ targetId }) => {
      const el = document.getElementById(targetId);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const focusLogin = () => {
    setActiveMode('login');
    setTimeout(() => {
      loginEmailRef.current?.focus();
    }, 60);
  };

  const focusRegister = () => {
    setActiveMode('register');
    setTimeout(() => {
      registerNameRef.current?.focus();
    }, 60);
  };

  const handleSelectSection = (sectionId, targetId) => {
    setActiveSection(sectionId);
    setVisibleSections((prev) => ({ ...prev, [sectionId]: true }));
    if (sectionId === 'home') {
      setActiveMode(null);
    }
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleNavbarSignIn = () => {
    handleSelectSection('home', 'home-section');
    focusLogin();
  };

  const handleNavbarSignUp = () => {
    handleSelectSection('home', 'home-section');
    focusRegister();
  };

  const handleCloseAuth = () => {
    setActiveMode(null);
  };

  const handleBackToHome = () => {
    handleSelectSection('home', 'home-section');
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-transparent">
      <Navbar
        user={null}
        activeSection={activeSection}
        activeAuthMode={activeMode}
        onSelectSection={handleSelectSection}
        onSignInClick={handleNavbarSignIn}
        onSignUpClick={handleNavbarSignUp}
      />

      <main className="w-full flex flex-col pt-16">
        <HomeSection
          activeMode={activeMode}
          loginEmailRef={loginEmailRef}
          registerNameRef={registerNameRef}
          onSelectLogin={focusLogin}
          onSelectRegister={focusRegister}
          onCloseAuth={handleCloseAuth}
          onAuthSuccess={onAuthSuccess}
        />

        <AboutSection
          isVisible={visibleSections.about}
          onBackToHome={handleBackToHome}
        />

        <FeaturesSection isVisible={visibleSections.features} />

        <ContactSection isVisible={visibleSections.contact} />
      </main>

      <Footer onSelectSection={handleSelectSection} />
    </div>
  );
}

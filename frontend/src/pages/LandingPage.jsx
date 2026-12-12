import ClosingFooterSection from '../components/landing/ClosingFooterSection.jsx';
import ComparisonSection from '../components/landing/ComparisonSection.jsx';
import FaqSection from '../components/landing/FaqSection.jsx';
import FeaturesBentoSection from '../components/landing/FeaturesBentoSection.jsx';
import FollowupShowcaseSection from '../components/landing/FollowupShowcaseSection.jsx';
import HeroSection from '../components/landing/HeroSection.jsx';
import MeasurementFlowSection from '../components/landing/MeasurementFlowSection.jsx';
import ObeSimulatorSection from '../components/landing/ObeSimulatorSection.jsx';
import RolesSection from '../components/landing/RolesSection.jsx';

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#FAF8F3] text-[#15333A]">
      <HeroSection />
      <MeasurementFlowSection />
      <RolesSection />
      <FeaturesBentoSection />
      <FollowupShowcaseSection />
      <ObeSimulatorSection />
      <ComparisonSection />
      <FaqSection />
      <ClosingFooterSection />
    </main>
  );
}

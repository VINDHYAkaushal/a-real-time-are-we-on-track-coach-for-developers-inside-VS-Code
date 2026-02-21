import { Hero } from './components/Hero';
import { Problem } from './components/Problem';
import { Solution } from './components/Solution';
import { BuildScore } from './components/BuildScore';
import { ForRecruiters } from './components/ForRecruiters';
import { Vision } from './components/Vision';
import { Footer } from './components/Footer';

export default function App() {
  return (
    <div className="min-h-screen bg-black text-white">
      <Hero />
      <Problem />
      <Solution />
      <BuildScore />
      <ForRecruiters />
      <Vision />
      <Footer />
    </div>
  );
}

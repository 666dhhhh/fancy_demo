import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { SimulationNode } from '../types';
import { Sparkles, Lock, ChevronLeft, Flag } from 'lucide-react';

interface CosmicViewProps {
  currentNode: SimulationNode;
  onNodeSelect: (node: SimulationNode) => void;
  onBack: () => void;
  isExpanding: boolean;
  loadingText?: string;
}

const CosmicView: React.FC<CosmicViewProps> = ({ currentNode, onNodeSelect, onBack, isExpanding, loadingText = "Simulating Futures..." }) => {
  const [transitionTarget, setTransitionTarget] = useState<string | null>(null);
  const [zoomOrigin, setZoomOrigin] = useState<{x: number, y: number}>({ x: 50, y: 50 });
  const [showBridges, setShowBridges] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const planetRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);

  // If node has children, show them as planets.
  const options = currentNode.children && currentNode.children.length > 0 
    ? currentNode.children 
    : [];

  // --- Depth Calculation for Starfield Effect ---
  const getDepth = (node: SimulationNode): number => {
    switch (node.type) {
        case 'root': return 0;
        case 'category': return 1;
        case 'major': return 2;
        case 'career': return 3;
        case 'outcome': return 3; // Treat outcome as deep
        default: return 0;
    }
  };

  const currentDepth = getDepth(currentNode);
  
  // Starfield Configuration based on Depth
  // We layer multiple star divs. As depth increases, we reveal more intense layers.
  const getStarLayersState = (depth: number) => {
      return {
          layer0Opacity: 0.6, // Base stars always visible
          layer1Opacity: depth >= 1 ? 0.7 : 0, // More stars
          layer2Opacity: depth >= 2 ? 0.8 : 0, // Bright stars
          layer3Opacity: depth >= 3 ? 1.0 : 0, // Warp/Intense stars
          
          // Background Gradient base
          bgGradient: depth >= 3 
            ? 'radial-gradient(circle at 50% 0%, #312e81 0%, #1e1b4b 40%, #020617 80%)' // Intense Deep Purple/Blue at end
            : 'radial-gradient(circle at 50% 0%, #1e1b4b 0%, #0f172a 50%, #020617 100%)' // Standard Deep Space
      };
  };

  const starState = getStarLayersState(currentDepth);

  useEffect(() => {
      // Immediately hide bridges whenever the node changes or we start expanding
      setShowBridges(false);
      
      // Do not schedule the bridge appearance if we are currently loading/simulating.
      // This effect will re-run when isExpanding flips to false.
      if (isExpanding) return;
      
      // Delay bridge appearance until after planets have started appearing/stabilized.
      const timer = setTimeout(() => {
          if (options.length > 0) {
             setShowBridges(true);
          }
      }, 800);
      
      return () => clearTimeout(timer);
  }, [currentNode.id, options.length, isExpanding]);

  const handleOptionClick = (node: SimulationNode) => {
    if (isExpanding) return;

    // Calculate Zoom Origin based on the clicked planet's position relative to container
    const index = options.findIndex(o => o.id === node.id);
    if (index !== -1 && planetRefs.current[index] && containerRef.current) {
        const planetRect = planetRefs.current[index]!.getBoundingClientRect();
        const containerRect = containerRef.current.getBoundingClientRect();

        // Calculate center percentage
        const x = ((planetRect.left + planetRect.width / 2 - containerRect.left) / containerRect.width) * 100;
        const y = ((planetRect.top + planetRect.height / 2 - containerRect.top) / containerRect.height) * 100;

        setZoomOrigin({ x, y });
    }

    setTransitionTarget(node.id);
    
    // Trigger transition animation then callback
    setTimeout(() => {
        onNodeSelect(node);
        setTransitionTarget(null);
        setZoomOrigin({ x: 50, y: 50 }); // Reset to center
        setShowBridges(false); // Reset bridges for next view
    }, 1000);
  };

  // High-performance loop to update bridge geometry strictly bound to moving elements
  useEffect(() => {
      let animationFrameId: number;

      const tick = () => {
          if (!containerRef.current || !showBridges || options.length === 0) {
              return;
          }

          const containerRect = containerRef.current.getBoundingClientRect();
          // Origin point: Bottom center of the screen
          const startX = containerRect.width / 2;
          const startY = containerRect.height - 60;

          options.forEach((_, i) => {
              const planetEl = planetRefs.current[i];
              const pathEl = pathRefs.current[i];

              if (planetEl && pathEl) {
                  const rect = planetEl.getBoundingClientRect();
                  
                  // Calculate absolute position relative to container
                  const targetX = rect.left + rect.width / 2 - containerRect.left;
                  const targetY = rect.top + rect.height / 2 - containerRect.top;

                  // Precision fix for infinite loops
                  if (!targetX || !targetY) return;

                  const startWidth = 2;    // Very narrow "beam" source
                  const endWidth = 40;     // Wide "landing" platform

                  // Draw trapezoid
                  const d = `M ${startX - startWidth} ${startY} L ${targetX - endWidth} ${targetY} L ${targetX + endWidth} ${targetY} L ${startX + startWidth} ${startY} Z`;
                  
                  pathEl.setAttribute('d', d);
              }
          });

          animationFrameId = requestAnimationFrame(tick);
      };

      if (showBridges) {
          tick();
      } else {
          // Reset paths if hidden
          options.forEach((_, i) => {
              if (pathRefs.current[i]) {
                  pathRefs.current[i]!.setAttribute('d', '');
              }
          });
      }

      return () => cancelAnimationFrame(animationFrameId);
  }, [showBridges, options.length]);


  // Generate 3D Radial Gradient string based on type
  const getPlanetGradient = (type: string) => {
    switch(type) {
      case 'category': return "radial-gradient(circle at 35% 35%, #bae6fd, #0ea5e9, #0c4a6e)"; // Sky
      case 'major': return "radial-gradient(circle at 35% 35%, #e9d5ff, #a855f7, #581c87)"; // Purple
      case 'career': return "radial-gradient(circle at 35% 35%, #fbcfe8, #ec4899, #831843)"; // Pink
      case 'outcome': return "radial-gradient(circle at 35% 35%, #a7f3d0, #10b981, #064e3b)"; // Emerald
      default: return "radial-gradient(circle at 35% 35%, #e2e8f0, #64748b, #0f172a)"; // Slate
    }
  };

  const getPlanetShadowColor = (type: string) => {
      switch(type) {
          case 'category': return 'rgba(14, 165, 233, 0.4)';
          case 'major': return 'rgba(168, 85, 247, 0.4)';
          case 'career': return 'rgba(236, 72, 153, 0.4)';
          case 'outcome': return 'rgba(16, 185, 129, 0.4)';
          default: return 'rgba(100, 116, 139, 0.4)';
      }
  };

  // Is Final Node?
  const isFinalNode = options.length === 0 && !isExpanding && currentNode.type !== 'root';

  // Format Retrospective Text
  const renderRetrospective = () => {
      const text = currentNode.retrospective || currentNode.aiAnalysis || currentNode.description;
      if (!text) return null;

      // Split by double newline or double space for paragraph breaks
      const paragraphs = text.split(/(?:\r\n|\r|\n|  )+/g);
      
      return paragraphs.map((para, i) => (
          <p key={i} className="mb-4 leading-relaxed font-light text-slate-200 text-justify">
              {para}
          </p>
      ));
  };

  return (
    <div className="w-full h-full relative overflow-hidden bg-slate-950 perspective-container group select-none transition-colors duration-1000 ease-in-out">
      
      {/* Explicit Keyframes for Floating Animation to ensure reliability */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-25px); }
        }
      `}</style>

      {/* --- DYNAMIC STARFIELD LAYERS --- */}
      {/* 
          Using mix-blend-mode: screen to ensure stars additively brighten the background.
          Using animate-pulse to create twinkling effect.
      */}
      
      {/* 0. Base Deep Background */}
      <div 
        className="absolute inset-0 z-0 transition-all duration-[2000ms] ease-in-out"
        style={{ 
            background: '#020617',
            backgroundImage: starState.bgGradient
        }}
      ></div>

      {/* 1. Grid of Destiny (Subtle) */}
      <div className={`absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:50px_50px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_100%)] pointer-events-none transform perspective-1000 rotateX(20deg) scale(1.5) opacity-20`}></div>
         
      {/* 2. Grain/Fog Texture */}
      <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/noise.png')] mix-blend-overlay"></div>

      {/* --- STAR LAYERS (Increasing Density/Brightness) --- */}
      
      {/* Layer 0: Base Stars (Always visible, slow) */}
      <div 
        className={`absolute inset-0 z-0 stars-bg mix-blend-screen animate-pulse-slow`}
        style={{ 
            transition: 'opacity 2s ease', 
            opacity: starState.layer0Opacity,
            animationDuration: '60s' // Slowest
        }}
      ></div>

      {/* Layer 1: Mid Density (Depth 1+) */}
      <div 
        className={`absolute inset-0 z-0 stars-bg mix-blend-screen animate-pulse`}
        style={{ 
            backgroundImage: 'radial-gradient(1.5px 1.5px at 100px 50px, #ffffff, rgba(0,0,0,0)), radial-gradient(1.5px 1.5px at 200px 150px, #ffffff, rgba(0,0,0,0)), radial-gradient(1px 1px at 300px 250px, #e2e8f0, rgba(0,0,0,0))',
            backgroundSize: '350px 350px',
            transition: 'opacity 2s ease', 
            opacity: starState.layer1Opacity,
            animationDuration: '40s', // Faster
            animationDelay: '-5s'
        }}
      ></div>

      {/* Layer 2: High Density & Brightness (Depth 2+) */}
      <div 
        className={`absolute inset-0 z-0 stars-bg mix-blend-screen animate-pulse`}
        style={{ 
            backgroundImage: 'radial-gradient(2px 2px at 50px 100px, #ffffff, rgba(0,0,0,0)), radial-gradient(2px 2px at 150px 200px, #bae6fd, rgba(0,0,0,0)), radial-gradient(2px 2px at 250px 50px, #ffffff, rgba(0,0,0,0)), radial-gradient(1px 1px at 350px 300px, #ffffff, rgba(0,0,0,0))',
            backgroundSize: '400px 400px',
            transition: 'opacity 2s ease', 
            opacity: starState.layer2Opacity,
            animationDuration: '25s', // Fast
            animationDelay: '-10s'
        }}
      ></div>

       {/* Layer 3: INTENSE / WARP (Depth 3+) */}
       <div 
        className={`absolute inset-0 z-0 stars-bg mix-blend-screen ${transitionTarget || currentDepth >= 3 ? 'warp-speed' : ''}`}
        style={{ 
            backgroundImage: 'radial-gradient(2.5px 2.5px at 20px 20px, #ffffff, rgba(0,0,0,0)), radial-gradient(2px 2px at 120px 220px, #e0f2fe, rgba(0,0,0,0)), radial-gradient(3px 3px at 320px 120px, #ffffff, rgba(0,0,0,0))',
            backgroundSize: '300px 300px',
            transition: 'opacity 1s ease', 
            opacity: starState.layer3Opacity,
            animationDuration: '1s' // Warp speed if active
        }}
      ></div>
      
      {/* Twinkle Overlay for Final Stage */}
      <div 
         className="absolute inset-0 z-0 animate-pulse pointer-events-none mix-blend-screen"
         style={{
             backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.1) 1px, transparent 1px)',
             backgroundSize: '60px 60px',
             opacity: starState.layer3Opacity * 0.5
         }}
      ></div>


      {/* 3D Scene Container */}
      <div 
        ref={containerRef}
        className={`w-full h-full relative transform-style-3d transition-transform duration-1000 ease-in-out flex flex-col
          ${transitionTarget ? 'scale-[15] opacity-0 ease-in' : 'scale-100 opacity-100'}
        `}
        style={{
            transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`
        }}
      >
        
        {/* Bridges Layer (Behind Planets) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-visible">
            <defs>
                <linearGradient id="bridgeGradient" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#fff" stopOpacity="0.4" />
                    <stop offset="20%" stopColor="#c084fc" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#e879f9" stopOpacity="0.0" />
                </linearGradient>
            </defs>
            {options.map((_, i) => (
                <path 
                    key={i} 
                    ref={el => { pathRefs.current[i] = el; }}
                    fill="url(#bridgeGradient)" 
                    className="transition-all ease-out blur-[1px] mix-blend-screen"
                    style={{ 
                        clipPath: showBridges ? 'inset(0 0 0 0)' : 'inset(100% 0 0 0)',
                        transition: 'clip-path 1000ms ease-out',
                        transitionDelay: `${i * 100}ms`
                    }}
                />
            ))}
        </svg>

        {/* The Planet Nodes Area */}
        <div className="flex-1 flex items-center justify-center pb-32">
             {/* Choices (Planets) */}
            {options.length > 0 && !isExpanding && (
                <div className="flex items-center justify-center gap-4 md:gap-12 lg:gap-24 w-full px-4 z-10 mt-10">
                    {options.map((opt, i) => {
                        const gradient = getPlanetGradient(opt.type);
                        const shadowColor = getPlanetShadowColor(opt.type);
                        const delay = i * 0.1;
                        
                        const displayDescription = opt.shortDescription || (opt.description.length > 60 ? opt.description.substring(0, 60) + "..." : opt.description);

                        return (
                            // Separate float animation from hover scaling
                            <div 
                                key={opt.id}
                                ref={el => { planetRefs.current[i] = el; }}
                                className="group/planet relative cursor-pointer flex flex-col items-center transform transition-transform duration-500 hover:scale-110 z-10 animate-fade-in"
                                onClick={() => handleOptionClick(opt)}
                            >
                                {/* Wrapper for Floating Animation */}
                                <div 
                                    className="flex flex-col items-center"
                                    style={{ animation: `float 6s ease-in-out infinite ${delay}s` }}
                                >
                                    {/* Tooltip on Hover */}
                                    <div className="absolute bottom-[130%] opacity-0 group-hover/planet:opacity-100 transition-all duration-300 w-56 p-4 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-xl text-left shadow-2xl z-50 pointer-events-none transform translate-y-4 group-hover/planet:translate-y-0">
                                        <div className="text-white font-bold text-sm mb-1">{opt.name}</div>
                                        <div className="text-slate-400 text-xs leading-relaxed line-clamp-3">{displayDescription}</div>
                                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-full w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-slate-900/95"></div>
                                    </div>

                                    {/* Planet Orb - 3D Effect */}
                                    <div className="relative">
                                        {/* Floor Shadow */}
                                        <div 
                                            className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-24 h-6 rounded-[100%] blur-xl opacity-60 transition-all duration-300 group-hover/planet:scale-75 group-hover/planet:opacity-40"
                                            style={{ backgroundColor: shadowColor }}
                                        ></div>
                                        
                                        {/* Sphere (Smaller size: w-20/24) */}
                                        <div 
                                            className={`w-20 h-20 md:w-24 md:h-24 rounded-full shadow-[inset_-8px_-8px_25px_rgba(0,0,0,0.5),0_0_15px_rgba(0,0,0,0.3)] relative overflow-hidden transition-all duration-300 ring-2 ring-white/5 group-hover/planet:ring-white/30`}
                                            style={{ background: gradient }}
                                        >
                                            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-30 mix-blend-overlay"></div>
                                        </div>
                                    </div>

                                    {/* Label Plate */}
                                    <div className="mt-6 bg-slate-950/80 backdrop-blur-xl border border-slate-700/50 px-3 py-1.5 rounded-xl text-center w-[140px] transform transition-all group-hover/planet:-translate-y-2 group-hover/planet:border-indigo-500/50 shadow-2xl flex items-center justify-center min-h-[40px]">
                                        <div className="text-slate-100 font-bold text-xs leading-tight break-words px-1 group-hover/planet:text-indigo-200 transition-colors whitespace-normal">
                                            {opt.name}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            
            {/* Terminal State Display - RETROSPECTIVE */}
            {isFinalNode && (
            <div className="relative z-10 text-center animate-float mb-20 max-w-2xl px-6">
                <div 
                    className={`w-32 h-32 md:w-40 md:h-40 rounded-full shadow-[inset_-20px_-20px_60px_rgba(0,0,0,0.5),0_0_50px_rgba(0,0,0,0.5)] flex items-center justify-center mb-8 mx-auto relative overflow-hidden`}
                    style={{ background: getPlanetGradient(currentNode.type) }}
                >
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-30 mix-blend-overlay"></div>
                    <Sparkles className="w-16 h-16 text-white/90 drop-shadow-lg relative z-10" />
                </div>
                
                <h2 className={`text-5xl font-bold mb-6 drop-shadow-xl tracking-tight font-display text-white`}>
                    {currentNode.name}
                </h2>
                
                {/* The Retrospective Card */}
                <div className={`
                    mt-4 p-8 rounded-2xl backdrop-blur-xl shadow-2xl border transition-colors
                    bg-slate-900/60 border-slate-700 text-slate-300
                `}>
                    <div className="flex items-center justify-center gap-2 mb-6 opacity-70 uppercase tracking-widest text-xs font-bold text-indigo-300">
                        <Flag className="w-4 h-4" /> Path Retrospective
                    </div>
                    <div className="text-lg">
                        {renderRetrospective()}
                    </div>
                </div>
            </div>
            )}
        </div>


        {/* The Current Node (Base Sphere) - Navigation Back */}
        {/* HIDDEN IN FINAL STEP */}
        {!isFinalNode && (
            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center justify-end">
                 <div 
                    onClick={() => currentNode.id !== 'root' && onBack()}
                    className={`relative w-24 h-24 transition-all duration-300 group/back
                        ${currentNode.id !== 'root' ? 'cursor-pointer hover:scale-105' : 'cursor-default'}
                    `}
                 >
                        {/* Shadow under yellow sphere */}
                        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-24 h-6 bg-amber-600/30 rounded-[100%] blur-xl"></div>

                        {/* Sphere - YELLOW/AMBER 3D Gradient */}
                       <div 
                            className={`absolute inset-0 rounded-full shadow-[inset_-10px_-10px_40px_rgba(66,32,6,0.8),0_0_40px_rgba(245,158,11,0.3)] overflow-hidden border-2 border-amber-500/20`}
                            style={{ background: 'radial-gradient(circle at 35% 35%, #fde68a, #f59e0b, #78350f)' }}
                       >
                            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-30 mix-blend-overlay"></div>
                       </div>
                       
                       {/* Hover Text */}
                       {currentNode.id !== 'root' && (
                        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-max opacity-0 group-hover/back:opacity-100 transition-all transform translate-y-2 group-hover/back:translate-y-0">
                             <div className="bg-slate-900/90 text-amber-200 text-xs font-bold px-3 py-1.5 rounded-full border border-amber-500/30 shadow-lg flex items-center gap-1">
                                <ChevronLeft className="w-3 h-3" /> Return
                             </div>
                        </div>
                       )}
                       
                       {/* Label for Current */}
                       <div className={`absolute bottom-8 left-0 right-0 text-center opacity-80 group-hover/back:opacity-100 pointer-events-none`}>
                           <span className="text-[10px] font-black uppercase tracking-widest text-amber-900 mix-blend-screen drop-shadow-sm">You Are Here</span>
                       </div>
                 </div>
            </div>
        )}

        {/* Loading State */}
        {isExpanding && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/60 backdrop-blur-sm">
                <div className="w-24 h-24 border-4 border-purple-500/30 border-t-purple-400 rounded-full animate-spin blur-[1px]"></div>
                <div className="mt-8 text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-300 to-sky-300 animate-pulse">
                    {loadingText}
                </div>
            </div>
        )}

      </div>
    </div>
  );
};

export default CosmicView;
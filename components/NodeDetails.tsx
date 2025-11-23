import React, { useState } from 'react';
import { SimulationNode } from '../types';
import { ArrowRight, GraduationCap, Briefcase, Trophy, Layers, Sparkles, PlayCircle, FileText, Video, ExternalLink, Link as LinkIcon } from 'lucide-react';

interface NodeDetailsProps {
  node: SimulationNode;
  pathContext: string[];
  onExpand: (node: SimulationNode) => void;
  isExpanding: boolean;
}

const NodeDetails: React.FC<NodeDetailsProps> = ({ node, pathContext }) => {

  const getTypeIcon = () => {
      switch(node.type) {
          case 'category': return <Layers className="w-4 h-4" />;
          case 'major': return <GraduationCap className="w-4 h-4" />;
          case 'career': return <Briefcase className="w-4 h-4" />;
          case 'outcome': return <Trophy className="w-4 h-4" />;
          default: return <Sparkles className="w-4 h-4" />;
      }
  };

  const getThemeColor = () => {
      switch(node.type) {
          case 'category': return 'text-sky-400 border-sky-800 bg-sky-950/30';
          case 'major': return 'text-purple-400 border-purple-800 bg-purple-950/30';
          case 'career': return 'text-pink-400 border-pink-800 bg-pink-950/30';
          case 'outcome': return 'text-emerald-400 border-emerald-800 bg-emerald-950/30';
          default: return 'text-slate-400 border-slate-700 bg-slate-800/50';
      }
  };

  // Helper to extract YouTube ID or return false
  const getEmbedUrl = (url: string) => {
      const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
      const match = url.match(regExp);
      if (match && match[2].length === 11) {
          return `https://www.youtube.com/embed/${match[2]}?controls=0`;
      }
      return null;
  };

  // Helper to generate metadata for non-video links
  const getResourceMeta = (url: string, index: number) => {
      try {
          const urlObj = new URL(url);
          const domain = urlObj.hostname.replace('www.', '');
          
          // Try to get title from path or fallback to domain
          let title = domain;
          const segments = urlObj.pathname.split('/').filter(s => s.length > 2);
          
          if (segments.length > 0) {
              const lastSegment = segments[segments.length - 1];
              // Clean up slug
              title = lastSegment
                  .replace(/[-_]/g, ' ')
                  .replace('.html', '')
                  .replace('.pdf', '')
                  .replace(/\d+/, ''); // remove numbers usually found in IDs
              
              // Truncate if too long
              if (title.length > 50) title = title.substring(0, 50) + '...';
          }
          
          // Capitalize first letter
          title = title.charAt(0).toUpperCase() + title.slice(1);

          // STRICTLY use pre-loaded cover image.
          // If preloading worked, this string is a valid cached URL.
          // If undefined, we fallback to a placeholder, NOT a new generator.
          const imageUrl = node.coverImages?.[index] || '';
          
          return { title, domain, imageUrl };
      } catch (e) {
          return { title: 'External Resource', domain: 'Link', imageUrl: '' };
      }
  };

  // Separate resources into Videos and Links
  const videoResources = node.resources?.filter(url => getEmbedUrl(url)) || [];
  const otherResources = node.resources?.filter(url => !getEmbedUrl(url)) || [];

  // Split logic: Featured (First 4) vs More (Rest)
  const featuredLinks = otherResources.slice(0, 4);
  const moreLinks = otherResources.slice(4);

  return (
    <div className="h-full flex flex-col w-full bg-slate-900 border-l border-slate-800">
      
      {/* Content Scroll Area */}
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8 custom-scrollbar">
        
        {/* Header Section */}
        <div>
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border w-fit mb-4 ${getThemeColor()}`}>
                {getTypeIcon()}
                {node.type === 'root' ? 'Start' : node.type}
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white leading-tight font-display tracking-tight">
                {node.name}
            </h2>
        </div>

        {/* Description Card */}
        <div className="prose prose-invert prose-lg max-w-none">
            <p className="text-slate-300 leading-relaxed font-light">
                {node.description}
            </p>
            {node.aiAnalysis && (
                <div className="mt-6 p-5 bg-indigo-950/20 rounded-xl border border-indigo-900/50 text-indigo-200">
                    <h4 className="text-indigo-400 font-bold text-xs uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Sparkles className="w-3 h-3" /> Timeline Insight
                    </h4>
                    <p className="text-sm m-0 italic text-indigo-200/80 leading-relaxed">"{node.aiAnalysis}"</p>
                </div>
            )}
        </div>

        {/* Path Context */}
        <div className="py-6 border-y border-slate-800/50">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                <Layers className="w-3 h-3" /> Journey So Far
            </h3>
            <div className="flex flex-wrap gap-2">
                {pathContext.map((step, i) => (
                    <div key={i} className="flex items-center text-sm text-slate-400 group">
                        {i > 0 && <ArrowRight className="w-3 h-3 mx-2 text-slate-700" />}
                        <span className={`px-3 py-1.5 rounded-lg border transition-all ${
                            i === pathContext.length - 1 
                            ? "bg-indigo-600/20 text-indigo-200 border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.1)]" 
                            : "bg-slate-800/50 border-slate-700/50 text-slate-400"
                        }`}>
                            {step}
                        </span>
                    </div>
                ))}
            </div>
        </div>

        {/* Resources Section (Dynamic) */}
        {(videoResources.length > 0 || otherResources.length > 0) && (
            <div className="space-y-6 pt-2">
                <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
                    <Video className="w-5 h-5 text-indigo-500" />
                    Featured Resources
                </h3>

                {/* Video Resources - Full Width */}
                {videoResources.slice(0, 2).map((url, idx) => (
                    <div key={idx} className="bg-slate-950/50 rounded-xl overflow-hidden border border-slate-800 group hover:border-indigo-900/50 transition-colors shadow-lg">
                        <div className="aspect-video w-full bg-slate-900 relative">
                            <iframe 
                                className="w-full h-full opacity-90 group-hover:opacity-100 transition-opacity"
                                src={getEmbedUrl(url) || ""} 
                                title={`Resource Video ${idx}`}
                                frameBorder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                            ></iframe>
                        </div>
                        <div className="p-4 flex items-center gap-2 bg-slate-900/50">
                             <PlayCircle className="w-4 h-4 text-pink-400" />
                             <span className="text-xs text-slate-400 font-medium">Video Lecture / Guide</span>
                        </div>
                    </div>
                ))}

                {/* Featured Links - Grid Layout with Cards (Max 4) */}
                {featuredLinks.length > 0 && (
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {featuredLinks.map((url, idx) => {
                            const meta = getResourceMeta(url, idx); // Uses pre-loaded images
                            return (
                             <a 
                                key={idx}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group relative flex flex-col bg-slate-800/30 rounded-xl border border-slate-700/50 hover:bg-slate-800 hover:border-indigo-500/50 transition-all overflow-hidden hover:shadow-xl hover:-translate-y-1"
                             >
                                {/* Generated Cover Image */}
                                <div className="h-32 w-full overflow-hidden relative bg-slate-800">
                                    <img 
                                        src={meta.imageUrl || `https://via.placeholder.com/400x225/1e293b/94a3b8?text=${encodeURIComponent(meta.domain)}`}
                                        alt={meta.title}
                                        loading="eager"
                                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-700"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent opacity-80"></div>
                                    
                                    {/* Domain Badge */}
                                    <div className="absolute top-2 right-2 px-2 py-1 bg-black/60 backdrop-blur-md rounded text-[10px] text-slate-300 font-bold border border-white/10 uppercase tracking-wide">
                                        {meta.domain}
                                    </div>
                                </div>

                                {/* Content */}
                                <div className="p-4 flex-1 flex flex-col justify-between">
                                    <div className="mb-2">
                                        <h4 className="text-sm font-semibold text-slate-200 group-hover:text-white leading-snug line-clamp-2">
                                            {meta.title}
                                        </h4>
                                    </div>
                                    
                                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-700/50">
                                        <span className="text-[10px] text-slate-500 flex items-center gap-1">
                                            <LinkIcon className="w-3 h-3" /> External
                                        </span>
                                        <ExternalLink className="w-3 h-3 text-slate-600 group-hover:text-indigo-400 transition-colors" />
                                    </div>
                                </div>
                             </a>
                            );
                        })}
                     </div>
                )}

                {/* More Links - Simple List for Overflow */}
                {moreLinks.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-slate-800/50">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <LinkIcon className="w-3 h-3" /> More to Explore
                        </h4>
                        <div className="space-y-2">
                            {moreLinks.map((url, idx) => {
                                const meta = getResourceMeta(url, idx + 4); 
                                return (
                                    <a 
                                        key={idx}
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block p-3 bg-slate-800/30 rounded-lg border border-slate-700/50 hover:bg-slate-800 hover:border-indigo-500/30 transition-all flex items-center justify-between group"
                                    >
                                        <div className="flex items-center gap-3 overflow-hidden">
                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-600 group-hover:bg-indigo-400 transition-colors"></div>
                                            <span className="text-sm text-slate-400 group-hover:text-indigo-200 truncate">{meta.title}</span>
                                        </div>
                                        <ExternalLink className="w-3 h-3 text-slate-600 group-hover:text-indigo-400 flex-shrink-0 ml-4" />
                                    </a>
                                )
                            })}
                        </div>
                    </div>
                )}
            </div>
        )}
        
        {/* Empty State / Fallback */}
        {videoResources.length === 0 && otherResources.length === 0 && node.type !== 'root' && (
            <div className="pt-4 border-t border-slate-800/50">
                 <p className="text-xs text-slate-500 italic">No specific external resources generated for this path yet.</p>
            </div>
        )}

      </div>
    </div>
  );
};

export default NodeDetails;
import React, { useState, useEffect } from 'react';
import TreeVisualization from './components/TreeVisualization';
import CosmicView from './components/CosmicView';
import NodeDetails from './components/NodeDetails';
import { SimulationNode } from './types';
import { getInitialCategories, simulateNextSteps } from './services/geminiService';
import { Network, RefreshCw, Wand2, ArrowRight, Map, ChevronLeft, ChevronRight } from 'lucide-react';

const initialRoot: SimulationNode = {
  id: 'root',
  name: 'My Start',
  type: 'root',
  description: 'The beginning of your journey. Tell us about yourself to reveal potential paths.',
  children: []
};

const App: React.FC = () => {
  const [treeData, setTreeData] = useState<SimulationNode>(initialRoot);
  const [selectedNode, setSelectedNode] = useState<SimulationNode>(initialRoot);
  const [isExpanding, setIsExpanding] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("Find where you shine...");
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  
  // Interaction State
  const [hasStarted, setHasStarted] = useState(false);
  const [userContext, setUserContext] = useState("");
  const [initializing, setInitializing] = useState(false);

  // Layout State
  const [isDetailsOpen, setIsDetailsOpen] = useState(true);

  useEffect(() => {
    if (!process.env.API_KEY) {
        setApiKeyMissing(true);
    }
  }, []);

  const getPathContext = (targetNode: SimulationNode): string[] => {
    const path: string[] = [];
    let current: SimulationNode | undefined = targetNode;
    
    while (current) {
        path.unshift(current.name);
        if (current.parentId && current.parentId !== 'root') {
            const parent = findNodeById(treeData, current.parentId);
            current = parent;
        } else if (current.parentId === 'root') {
            path.unshift(treeData.name);
            current = undefined;
        } else {
            current = undefined;
        }
    }
    return path;
  };

  const findNodeById = (root: SimulationNode, id: string): SimulationNode | undefined => {
      if (root.id === id) return root;
      if (root.children) {
          for (const child of root.children) {
              const found = findNodeById(child, id);
              if (found) return found;
          }
      }
      return undefined;
  };
  
  const addChildrenToNode = (root: SimulationNode, parentId: string, newChildren: SimulationNode[]): SimulationNode => {
      if (root.id === parentId) {
          return { ...root, children: [...root.children, ...newChildren] };
      }
      if (root.children) {
          return {
              ...root,
              children: root.children.map(child => addChildrenToNode(child, parentId, newChildren))
          };
      }
      return root;
  };

  const handleStartSimulation = async () => {
      if (!userContext.trim()) return;
      setInitializing(true);
      setLoadingStatus("Analyzing Context...");
      
      try {
          // This will now wait for image preloading as well
          setLoadingStatus("Journey starts...");
          const result = await getInitialCategories(userContext);
          
          setLoadingStatus("Finalizing Experience...");
          const newRoot: SimulationNode = {
              ...initialRoot,
              name: "My Start",
              description: result.rootDescription || `Based on: "${userContext}"`,
              children: result.options.map((opt: any, idx: number) => ({
                  id: `cat-${idx}-${Date.now()}`,
                  name: opt.name,
                  type: 'category',
                  description: opt.description,
                  shortDescription: opt.shortDescription,
                  resources: opt.resources, 
                  coverImages: opt.coverImages, // Map generated images
                  children: [],
                  parentId: 'root',
                  aiAnalysis: "Based on your background, this is a strong potential direction."
              }))
          };

          setTreeData(newRoot);
          setSelectedNode(newRoot);
          setHasStarted(true);
      } catch (error) {
          console.error("Initialization failed", error);
          alert("Could not start simulation. Please check your connection.");
      } finally {
          setInitializing(false);
      }
  };

  const handleNodeInteraction = async (node: SimulationNode) => {
    setSelectedNode(node);
    if (!isDetailsOpen) setIsDetailsOpen(true); 

    if (node.type === 'career') return;

    if (node.children && node.children.length > 0) return;
    if (node.type === 'outcome') return;

    if (isExpanding) return;
    setIsExpanding(true);
    setLoadingStatus("Find where you shine...");

    try {
        let newOptions = [];
        let analysis = "";

        const path = getPathContext(node);
        
        // This will now wait for image generation
        setLoadingStatus("Find where you shine...");
        const result = await simulateNextSteps(node, path);
        newOptions = result.options;
        analysis = result.analysis;

        setLoadingStatus("Finalizing...");
        if (newOptions.length > 0) {
            const newChildren: SimulationNode[] = newOptions.map((opt: any, idx: number) => ({
                id: `${node.id}-${idx}-${Date.now()}`,
                name: opt.name,
                type: opt.type,
                description: opt.description,
                shortDescription: opt.shortDescription,
                retrospective: opt.retrospective,
                resources: opt.resources,
                coverImages: opt.coverImages, // Map generated images
                children: [],
                parentId: node.id,
                aiAnalysis: analysis
            }));

            const newTree = addChildrenToNode(treeData, node.id, newChildren);
            setTreeData(newTree);
            
            const updatedNode = findNodeById(newTree, node.id);
            if (updatedNode) setSelectedNode(updatedNode);
        }
    } catch (error) {
        console.error("Failed to expand:", error);
    } finally {
        setIsExpanding(false);
    }
  };

  const handleBack = () => {
    if (selectedNode.id === 'root') return;
    if (selectedNode.parentId) {
        const parent = findNodeById(treeData, selectedNode.parentId);
        if (parent) {
            setSelectedNode(parent);
        }
    }
  };

  const handleReset = () => {
      setTreeData(initialRoot);
      setSelectedNode(initialRoot);
      setHasStarted(false);
      setUserContext("");
  };

  const currentPath = getPathContext(selectedNode);

  if (apiKeyMissing) {
      return (
          <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-200 p-4">
              <div className="max-w-md text-center space-y-4">
                  <div className="w-16 h-16 bg-red-900/30 rounded-full flex items-center justify-center mx-auto text-red-400">
                      <Network className="w-8 h-8" />
                  </div>
                  <h1 className="text-2xl font-bold">API Key Missing</h1>
                  <p className="text-slate-400">Please provide a valid Google Gemini API Key in the environment variables to start the simulation.</p>
              </div>
          </div>
      )
  }

  return (
    <div className="h-screen w-screen flex flex-col md:flex-row bg-slate-950 overflow-hidden text-slate-100 font-sans relative">
      
      {/* Mini-Map Overlay */}
      {hasStarted && (
        <div className="absolute top-4 left-4 z-30 w-64 h-48 bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-700 shadow-2xl overflow-hidden animate-fade-in transition-opacity hover:opacity-100 opacity-80 hidden md:block pointer-events-auto">
            <div className="absolute top-2 left-2 flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest z-10 pointer-events-none">
                <Map className="w-3 h-3" /> Navigation Map
            </div>
            <TreeVisualization 
                data={treeData} 
                onNodeClick={() => {}} 
                selectedNodeId={selectedNode.id}
                isMiniMap={true}
            />
        </div>
      )}

      {/* Main Visualization Area */}
      <div className="flex-1 relative flex flex-col h-[45vh] md:h-full min-w-0 transition-all duration-300">
        
        {/* Onboarding Input Overlay */}
        {!hasStarted && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur-sm p-4 animate-fade-in">
                <div className="flex flex-col items-center w-full max-w-xl text-center">
                    <h2 className="text-5xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-br from-indigo-300 via-purple-300 to-pink-300 mb-3 tracking-tight drop-shadow-sm font-display">
                        Reveal your potential
                    </h2>
                    <p className="text-slate-400 mb-8 text-sm uppercase tracking-widest font-medium">tell me more about yourself</p>
                    
                    <div className="w-full relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full blur opacity-25 group-hover:opacity-40 transition-opacity duration-1000"></div>
                        <div className="relative flex items-center">
                            <input 
                                autoFocus
                                type="text" 
                                value={userContext}
                                onChange={(e) => setUserContext(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleStartSimulation()}
                                disabled={initializing}
                                className="w-full bg-slate-900 border border-slate-700 rounded-full py-5 pl-8 pr-16 text-xl text-white focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 outline-none transition-all shadow-2xl placeholder-slate-600"
                                placeholder="I love art, math, and solving puzzles..."
                            />
                            <button 
                                onClick={handleStartSimulation}
                                disabled={!userContext || initializing}
                                className="absolute right-2 w-12 h-12 bg-slate-800 hover:bg-purple-600 text-purple-400 hover:text-white rounded-full flex items-center justify-center transition-all disabled:opacity-0 disabled:scale-75 border border-slate-700 hover:border-purple-500"
                            >
                                {initializing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-6 h-6" />}
                            </button>
                        </div>
                    </div>
                    {initializing && (
                        <div className="mt-4 text-purple-400 animate-pulse text-sm font-medium">
                            {loadingStatus}
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* 3D View */}
        <CosmicView 
            currentNode={selectedNode}
            onNodeSelect={handleNodeInteraction}
            onBack={handleBack}
            isExpanding={isExpanding}
            loadingText={loadingStatus}
        />
        
        {/* Reset / Controls */}
        {hasStarted && (
            <div className="absolute top-4 right-4 z-20 flex gap-2">
                 <button 
                  onClick={handleReset}
                  className="bg-slate-900/80 hover:bg-slate-800 text-slate-300 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 border border-slate-700 shadow-lg transition-all hover:text-white"
                >
                  <RefreshCw className="w-4 h-4" />
                  Restart
                </button>
            </div>
        )}

        {/* Sidebar Toggle Button */}
        {hasStarted && (
            <button
                onClick={() => setIsDetailsOpen(!isDetailsOpen)}
                className="absolute top-1/2 -translate-y-1/2 right-0 z-50 bg-slate-900 border border-slate-700 border-r-0 text-slate-400 p-2 rounded-l-xl hover:text-white hover:bg-indigo-600 transition-colors shadow-[0_0_20px_rgba(0,0,0,0.5)] hidden md:flex items-center justify-center group"
                aria-label={isDetailsOpen ? "Collapse Details" : "Expand Details"}
                title={isDetailsOpen ? "Collapse Details" : "Expand Details"}
            >
                {isDetailsOpen ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
        )}
      </div>

      {/* Side Panel Details */}
      <div className={`
         bg-slate-900 border-l border-slate-800 shadow-2xl z-30 relative flex-shrink-0 transition-all duration-300 ease-in-out
         md:block
         ${isDetailsOpen ? 'md:w-[420px] lg:w-[480px] translate-x-0 opacity-100' : 'md:w-0 translate-x-10 opacity-0 md:border-none'}
         h-[55vh] md:h-full w-full
      `}>
         <div className="w-full md:w-[420px] lg:w-[480px] h-full overflow-hidden">
            <NodeDetails 
                node={selectedNode} 
                pathContext={currentPath}
                onExpand={handleNodeInteraction}
                isExpanding={isExpanding}
            />
         </div>
      </div>

    </div>
  );
};

export default App;
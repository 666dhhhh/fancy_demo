import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { SimulationNode } from '../types';

interface TreeVisualizationProps {
  data: SimulationNode;
  onNodeClick: (node: SimulationNode) => void;
  selectedNodeId: string | null;
  isMiniMap?: boolean;
}

const TreeVisualization: React.FC<TreeVisualizationProps> = ({ data, onNodeClick, selectedNodeId, isMiniMap = false }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  useEffect(() => {
    if (!data || !svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    
    // Clear previous
    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
        .attr("width", width)
        .attr("height", height)
        .style("background-color", isMiniMap ? "transparent" : "#020617");

    const g = svg.append("g");

    // Enable zoom for both modes
    const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent(isMiniMap ? [0.2, 2.5] : [0.1, 3])
        .on("zoom", (event) => {
             g.attr("transform", event.transform);
        });
    
    zoomRef.current = zoom;
    svg.call(zoom);

    // Hierarchy
    const root = d3.hierarchy<SimulationNode>(data);
    
    // Layout 
    // MiniMap: Tighter layout
    const nodeWidth = isMiniMap ? 100 : 240; 
    const nodeHeight = isMiniMap ? 40 : 80;
    
    const treeLayout = d3.tree<SimulationNode>()
        .nodeSize([nodeHeight, nodeWidth])
        .separation((a, b) => (a.parent === b.parent ? 1.2 : 1.5));

    treeLayout(root);

    // Initial positioning
    if (isMiniMap) {
        // Fit to view logic for MiniMap
        // Find bounds
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        root.descendants().forEach(d => {
            if (d.x < x0) x0 = d.x;
            if (d.x > x1) x1 = d.x;
            if (d.y < y0) y0 = d.y;
            if (d.y > y1) y1 = d.y;
        });
        
        // Scale to fit
        const treeWidth = y1 - y0;
        const treeHeight = x1 - x0;
        
        // Simple scale heuristic
        const scale = Math.min(width / (treeWidth + 100), height / (treeHeight + 100), 0.6);
        // Center vertically, align left-ish
        const initialTransform = d3.zoomIdentity
            .translate(50, height/2)
            .scale(scale);
            
        svg.call(zoom.transform, initialTransform);

    } else {
        const initialTransform = d3.zoomIdentity
            .translate(100, height / 2)
            .scale(1);
        svg.call(zoom.transform, initialTransform);
    }

    // Render Links
    g.selectAll(".link")
        .data(root.links())
        .enter()
        .append("path")
        .attr("class", "link")
        .attr("fill", "none")
        .attr("stroke", isMiniMap ? "#475569" : "#334155") 
        .attr("stroke-width", isMiniMap ? 2 : 1.5)
        .attr("d", d3.linkHorizontal()
            .x((d: any) => d.y)
            .y((d: any) => d.x) as any
        );

    // Render Nodes
    const node = g.selectAll(".node")
        .data(root.descendants())
        .enter()
        .append("g")
        .attr("class", "node")
        .attr("transform", (d: any) => `translate(${d.y},${d.x})`)
        .style("cursor", isMiniMap ? "grab" : "pointer")
        .on("click", (event, d) => {
            if (!isMiniMap) {
                event.stopPropagation();
                onNodeClick(d.data);
            }
        });

    // Node Circles
    node.append("circle")
        .attr("r", (d) => {
            const base = d.data.id === 'root' ? 24 : 14;
            return isMiniMap ? base * 0.8 : base;
        })
        .attr("fill", (d) => {
             if (d.data.id === selectedNodeId) return "#facc15"; 
             switch(d.data.type) {
                 case 'root': return "#f8fafc";
                 case 'category': return "#0ea5e9";
                 case 'major': return "#a855f7";
                 case 'career': return "#ec4899";
                 case 'outcome': return "#10b981";
                 default: return "#94a3b8";
             }
        })
        .attr("stroke", (d) => d.data.id === selectedNodeId ? "#ffffff" : "#1e293b")
        .attr("stroke-width", (d) => d.data.id === selectedNodeId ? (isMiniMap ? 2 : 4) : 2);

    // Labels (Simplified for MiniMap)
    if (!isMiniMap) {
        node.append("text")
            .attr("dy", (d) => d.data.id === 'root' ? 35 : 32)
            .attr("x", 0)
            .style("text-anchor", "middle")
            .text((d) => {
                const name = d.data.name;
                return name.length > 20 ? name.substring(0, 18) + "..." : name;
            })
            .style("font-size", "12px")
            .style("font-weight", "500")
            .style("fill", "#f1f5f9");
    }

  }, [data, selectedNodeId, isMiniMap]);

  return (
    <div ref={containerRef} className={`w-full h-full overflow-hidden relative ${isMiniMap ? '' : 'bg-slate-950'}`}>
      <svg ref={svgRef} className="w-full h-full block cursor-move"></svg>
    </div>
  );
};

export default TreeVisualization;
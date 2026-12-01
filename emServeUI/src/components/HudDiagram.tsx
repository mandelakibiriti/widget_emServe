export function HudDiagram() {
  return (
    <div className="w-full min-h-screen bg-slate-950 flex items-center justify-center p-8">
      <svg
        width="420"
        height="900"
        viewBox="0 0 420 900"
        xmlns="http://www.w3.org/2000/svg"
        className="shadow-2xl">
        
        {/* Main Container */}
        <rect
          x="0"
          y="0"
          width="420"
          height="900"
          rx="12"
          fill="#0f172a"
          stroke="#334155"
          strokeWidth="1" />
        

        {/* Header */}
        <rect x="0" y="0" width="420" height="48" rx="12" fill="#1e293b" />
        <line
          x1="0"
          y1="48"
          x2="420"
          y2="48"
          stroke="#334155"
          strokeWidth="1" />
        

        {/* Header Title */}
        <text x="20" y="30" fill="#ef4444" fontSize="14" fontWeight="600">
          🚨
        </text>
        <text x="45" y="30" fill="#f1f5f9" fontSize="14" fontWeight="600">
          Emergency HUD
        </text>

        {/* Header Icons */}
        <circle
          cx="365"
          cy="24"
          r="8"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.5" />
        
        <circle
          cx="365"
          cy="24"
          r="4"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1" />
        
        <line
          x1="388"
          y1="24"
          x2="398"
          y2="24"
          stroke="#94a3b8"
          strokeWidth="1.5" />
        
        <line
          x1="408"
          y1="18"
          x2="414"
          y2="24"
          stroke="#94a3b8"
          strokeWidth="1.5" />
        
        <line
          x1="408"
          y1="30"
          x2="414"
          y2="24"
          stroke="#94a3b8"
          strokeWidth="1.5" />
        

        {/* Scene Location */}
        <rect
          x="16"
          y="64"
          width="388"
          height="36"
          rx="6"
          fill="#1e293b"
          stroke="#334155"
          strokeWidth="1" />
        
        {/* <text x="28" y="86" fill="#f87171" fontSize="12">
          📍
        </text>
        <text x="50" y="86" fill="#cbd5e1" fontSize="12" fontWeight="500">
          Scene:
        </text>
        <text x="95" y="86" fill="#cbd5e1" fontSize="12">
          Westlands, Nairobi
        </text> */}

        {/* Section Title */}
        {/* <text
          x="16"
          y="126"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="600"
          letterSpacing="0.5">
          
          NEAREST FACILITIES
        </text> */}

        {/* Hospital Card 1 */}
        <rect
          x="16"
          y="136"
          width="388"
          height="68"
          rx="6"
          fill="#1e293b33"
          stroke="#334155"
          strokeWidth="1" />
        
        <circle
          cx="30"
          cy="158"
          r="7"
          fill="none"
          stroke="#64748b"
          strokeWidth="1.5" />
        
        <text x="50" y="156" fill="#64748b" fontSize="11">
          #1
        </text>
        <text x="70" y="156" fill="#f1f5f9" fontSize="13" fontWeight="500">
          Kenyatta National Hospital
        </text>
        <rect x="360" y="148" width="32" height="16" rx="3" fill="#334155" />
        <text x="365" y="159" fill="#cbd5e1" fontSize="9">
          Level 6
        </text>

        <text x="50" y="174" fill="#94a3b8" fontSize="10">
          📍 3.2 km
        </text>
        <text x="130" y="174" fill="#4ade80" fontSize="10">
          🕐 8 min ETA
        </text>
        <text x="50" y="190" fill="#94a3b8" fontSize="10">
          📞 0722-000-001
        </text>

        {/* Hospital Card 2 - Selected */}
        <rect
          x="16"
          y="212"
          width="388"
          height="68"
          rx="6"
          fill="#1e3a8a33"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <circle
          cx="30"
          cy="234"
          r="7"
          fill="none"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <circle cx="30" cy="234" r="3.5" fill="#3b82f6" />
        <text x="50" y="232" fill="#64748b" fontSize="11">
          #2
        </text>
        <text x="70" y="232" fill="#f1f5f9" fontSize="13" fontWeight="500">
          Nairobi Hospital
        </text>
        <rect x="360" y="224" width="32" height="16" rx="3" fill="#334155" />
        <text x="365" y="235" fill="#cbd5e1" fontSize="9">
          Level 5
        </text>

        <text x="50" y="250" fill="#94a3b8" fontSize="10">
          📍 5.1 km
        </text>
        <text x="130" y="250" fill="#facc15" fontSize="10">
          🕐 14 min ETA
        </text>
        <text x="50" y="266" fill="#94a3b8" fontSize="10">
          📞 0733-000-002
        </text>

        {/* Hospital Card 3 */}
        <rect
          x="16"
          y="288"
          width="388"
          height="68"
          rx="6"
          fill="#1e293b33"
          stroke="#334155"
          strokeWidth="1" />
        
        <circle
          cx="30"
          cy="310"
          r="7"
          fill="none"
          stroke="#64748b"
          strokeWidth="1.5" />
        
        <text x="50" y="308" fill="#64748b" fontSize="11">
          #3
        </text>
        <text x="70" y="308" fill="#f1f5f9" fontSize="13" fontWeight="500">
          MP Shah Hospital
        </text>
        <rect x="360" y="300" width="32" height="16" rx="3" fill="#334155" />
        <text x="365" y="311" fill="#cbd5e1" fontSize="9">
          Level 5
        </text>

        <text x="50" y="326" fill="#94a3b8" fontSize="10">
          📍 6.8 km
        </text>
        <text x="130" y="326" fill="#facc15" fontSize="10">
          🕐 18 min ETA
        </text>
        <text x="50" y="342" fill="#94a3b8" fontSize="10">
          📞 0711-000-003
        </text>

        {/* Send To Section */}
        <text
          x="16"
          y="382"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="600"
          letterSpacing="0.5">
          
          SEND REPORT TO
        </text>

        <rect
          x="16"
          y="392"
          width="388"
          height="48"
          rx="6"
          fill="#1e293b"
          stroke="#334155"
          strokeWidth="1" />
        
        <text x="28" y="410" fill="#f1f5f9" fontSize="12" fontWeight="500">
          Nairobi Hospital
        </text>
        <text x="28" y="426" fill="#94a3b8" fontSize="10">
          Email:{' '}
        </text>
        <text x="60" y="426" fill="#cbd5e1" fontSize="10">
          er@nairobihospital.org
        </text>
        <text x="240" y="426" fill="#94a3b8" fontSize="10">
          Phone:{' '}
        </text>
        <text x="275" y="426" fill="#cbd5e1" fontSize="10">
          0733-000-002
        </text>

        {/* Manual Input */}
        <text x="16" y="458" fill="#94a3b8" fontSize="9">
          Or enter email / hospital name manually
        </text>
        <rect
          x="16"
          y="464"
          width="388"
          height="32"
          rx="6"
          fill="#0f172a"
          stroke="#334155"
          strokeWidth="1" />
        
        <text x="28" y="484" fill="#64748b" fontSize="11">
          e.g. doctor@hospital.com
        </text>

        {/* Protocol Section */}
        <text
          x="16"
          y="520"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="600"
          letterSpacing="0.5">
          
          PROTOCOL CHECKLIST
        </text>
        <circle cx="390" cy="516" r="3" fill="#3b82f6" />
        <circle cx="390" cy="516" r="6" fill="#3b82f6" opacity="0.3">
          <animate
            attributeName="r"
            from="6"
            to="10"
            dur="1s"
            repeatCount="indefinite" />
          
          <animate
            attributeName="opacity"
            from="0.3"
            to="0"
            dur="1s"
            repeatCount="indefinite" />
          
        </circle>

        <rect
          x="16"
          y="530"
          width="388"
          height="160"
          rx="6"
          fill="#0f172a"
          stroke="#334155"
          strokeWidth="1" />
        

        {/* Protocol Items */}
        <rect
          x="28"
          y="544"
          width="12"
          height="12"
          rx="2"
          fill="none"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <line
          x1="30"
          y1="550"
          x2="33"
          y2="553"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <line
          x1="33"
          y1="553"
          x2="38"
          y2="546"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <text
          x="48"
          y="554"
          fill="#64748b"
          fontSize="11"
          textDecoration="line-through">
          
          Ensure scene safety and don PPE.
        </text>

        <rect
          x="28"
          y="568"
          width="12"
          height="12"
          rx="2"
          fill="none"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <line
          x1="30"
          y1="574"
          x2="33"
          y2="577"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <line
          x1="33"
          y1="577"
          x2="38"
          y2="570"
          stroke="#3b82f6"
          strokeWidth="1.5" />
        
        <text
          x="48"
          y="578"
          fill="#64748b"
          fontSize="11"
          textDecoration="line-through">
          
          Assess airway, breathing, circulation.
        </text>

        <rect
          x="28"
          y="592"
          width="12"
          height="12"
          rx="2"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.5" />
        
        <text x="48" y="602" fill="#f1f5f9" fontSize="11">
          Apply high-flow oxygen via mask at 15 L/min.
        </text>

        <rect
          x="28"
          y="616"
          width="12"
          height="12"
          rx="2"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.5" />
        
        <text x="48" y="626" fill="#f1f5f9" fontSize="11">
          Establish IV access with two large-bore
        </text>

        <rect
          x="28"
          y="640"
          width="12"
          height="12"
          rx="2"
          fill="none"
          stroke="#64748b"
          strokeWidth="1.5" />
        
        <text x="48" y="650" fill="#f1f5f9" fontSize="11">
          Administer 1L Normal Saline bolus if
        </text>
        <rect x="280" y="644" width="2" height="12" fill="#3b82f6">
          <animate
            attributeName="opacity"
            values="1;0;1"
            dur="1s"
            repeatCount="indefinite" />
          
        </rect>

        <rect
          x="28"
          y="664"
          width="12"
          height="12"
          rx="2"
          fill="none"
          stroke="#64748b"
          strokeWidth="1.5" />
        
        <text x="48" y="674" fill="#64748b" fontSize="11">
          Prepare for immediate transport to...
        </text>

        {/* Other Actions */}
        <text
          x="16"
          y="710"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="600"
          letterSpacing="0.5">
          
          OTHER ACTIONS TAKEN
        </text>
        <rect
          x="16"
          y="718"
          width="388"
          height="72"
          rx="6"
          fill="#0f172a"
          stroke="#334155"
          strokeWidth="1" />
        
        <text x="28" y="738" fill="#cbd5e1" fontSize="11">
          Patient conscious and responsive. Vitals stable.
        </text>
        <text x="28" y="754" fill="#cbd5e1" fontSize="11">
          BP: 120/80, HR: 78, SpO2: 98%. No visible
        </text>
        <text x="28" y="770" fill="#cbd5e1" fontSize="11">
          bleeding. Cervical collar applied as precaution.
        </text>

        {/* Generate Report Button */}
        <rect x="16" y="806" width="388" height="40" rx="6" fill="#2563eb" />
        <text x="140" y="831" fill="#ffffff" fontSize="13" fontWeight="500">
          📤 Generate & Send Report
        </text>

        {/* Subtle shadow effect */}
        <defs>
          <filter id="shadow">
            <feDropShadow dx="0" dy="4" stdDeviation="8" floodOpacity="0.3" />
          </filter>
        </defs>
      </svg>
    </div>);

}
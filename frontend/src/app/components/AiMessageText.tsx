import React from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useAppContext } from "../context/AppContext";

interface PageLinkRule {
  labelPattern: RegExp;
  tab: string;
  adminOnly: boolean;
  forUserTab?: string;
}

const PAGE_LINK_RULES: PageLinkRule[] = [
  // Multi-word exact UI screen names (case-insensitive)
  { labelPattern: /Academic Terms/i, tab: "terms", adminOnly: true },
  {
    labelPattern: /Rooms\s*(?:&|and)\s*Spaces/i,
    tab: "rooms",
    adminOnly: true,
  },
  {
    labelPattern: /Curriculum\s*(?:&|and)\s*Subjects/i,
    tab: "subjects",
    adminOnly: true,
  },
  {
    labelPattern: /Timeslots\s*(?:&|and)\s*Schedule/i,
    tab: "timeslots",
    adminOnly: true,
  },
  { labelPattern: /Creation Instances/i, tab: "instances", adminOnly: true },
  {
    labelPattern: /Cohorts\s*(?:&|and)\s*Sections/i,
    tab: "sections",
    adminOnly: true,
  },
  {
    labelPattern: /Cohorts\s*(?:&|and)\s*Students/i,
    tab: "sections",
    adminOnly: true,
  },
  {
    labelPattern: /Students\s+Directory/i,
    tab: "students",
    adminOnly: true,
  },
  {
    labelPattern: /Classrooms\s*(?:\/|&|and)\s*Sections/i,
    tab: "sections",
    adminOnly: true,
  },
  {
    labelPattern: /Irregular\s+Students/i,
    tab: "sections",
    adminOnly: true,
  },
  {
    labelPattern: /Enroll\s+Subjects/i,
    tab: "sections",
    adminOnly: false,
    forUserTab: "terms",
  },
  { labelPattern: /Room Blocked Slots/i, tab: "room-blocked", adminOnly: true },
  {
    labelPattern: /Instructor Availability/i,
    tab: "instructor-availability",
    adminOnly: true,
  },
  {
    labelPattern: /Subject Adjustments/i,
    tab: "subject-adjustments",
    adminOnly: true,
  },
  {
    labelPattern: /Preference Analytics/i,
    tab: "preferences-analytics",
    adminOnly: true,
  },
  { labelPattern: /Timetable Canvas/i, tab: "canvas", adminOnly: true },
  { labelPattern: /View Timetable/i, tab: "canvas", adminOnly: true },
  { labelPattern: /Solver Telemetry/i, tab: "telemetry", adminOnly: true },
  { labelPattern: /Institutional Scope/i, tab: "terms", adminOnly: true },
  { labelPattern: /Per-Term Scope/i, tab: "instances", adminOnly: true },
  { labelPattern: /Draft Timetable Scope/i, tab: "canvas", adminOnly: true },
  {
    labelPattern: /Schedule Preferences/i,
    tab: "preferences-analytics",
    adminOnly: false,
    forUserTab: "preferences",
  },
  {
    labelPattern: /My Schedule/i,
    tab: "canvas",
    adminOnly: false,
    forUserTab: "schedule",
  },
  // Single-word exact capitalized UI nav labels (case-sensitive so normal lowercase nouns don't trigger)
  { labelPattern: /\bInstructors\b/, tab: "instructors", adminOnly: true },
  { labelPattern: /\bStudents\b/, tab: "students", adminOnly: true },
  { labelPattern: /\bModalities\b/, tab: "modalities", adminOnly: true },
  {
    labelPattern: /\bPreferences\b/,
    tab: "preferences-analytics",
    adminOnly: false,
    forUserTab: "preferences",
  },
  {
    labelPattern: /\bDashboard\b/,
    tab: "terms",
    adminOnly: false,
    forUserTab: "terms",
  },
];

const COMBINED_PAGE_REGEX = new RegExp(
  `(${PAGE_LINK_RULES.map((r) => r.labelPattern.source).join("|")})`,
  "g",
);

function findMatchingRule(text: string): PageLinkRule | undefined {
  return PAGE_LINK_RULES.find((rule) => {
    const exact = new RegExp(
      `^(?:${rule.labelPattern.source})$`,
      rule.labelPattern.flags.replace("g", ""),
    );
    return exact.test(text);
  });
}

interface AiMessageTextProps {
  text: string;
  userRole: "admin" | "instructor" | "student";
  onNavigate?: () => void;
}

export function AiMessageText({
  text,
  userRole,
  onNavigate,
}: AiMessageTextProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeTerm, timetables } = useAppContext();

  const redirectToTab = (rule: PageLinkRule) => {
    const targetTab =
      userRole === "admin" ? rule.tab : (rule.forUserTab ?? rule.tab);
    const params = new URLSearchParams(searchParams);
    params.set("tab", targetTab);

    if (userRole === "admin") {
      params.delete("rosterTab");
      params.delete("studentId");
      params.delete("sectionId");
      const isStage1 = [
        "terms",
        "rooms",
        "subjects",
        "instructors",
        "students",
        "modalities",
        "timeslots",
      ].includes(targetTab);
      if (isStage1) {
        params.delete("termId");
        params.delete("term");
        params.delete("instanceId");
      } else if (!params.get("termId") && activeTerm?.id) {
        params.set("termId", activeTerm.id);
        params.set("term", activeTerm.name);
      }
      if (!["canvas", "telemetry", "weights", "rerun"].includes(targetTab)) {
        params.delete("instanceId");
      } else if (
        (targetTab === "canvas" || targetTab === "telemetry") &&
        !params.get("instanceId") &&
        timetables.length > 0
      ) {
        const preferred = timetables.find((t) => !t.isActive) || timetables[0];
        if (preferred) {
          params.set("instanceId", preferred.id);
        }
      }
    }

    navigate(`/dashboard?${params.toString()}`);
    onNavigate?.();
  };

  // Clean leading markdown bullet asterisks ("* item" -> "• item") and headings ("### Title" -> "**Title**")
  const normalizedLines = text.split("\n").map((line) => {
    const bulletClean = line.replace(/^(\s*)\*\s+/, "$1• ");
    const headingMatch = bulletClean.match(/^\s*#{1,6}\s+(.*)$/);
    if (headingMatch?.[1]) {
      return `**${headingMatch[1].replace(/\*\*/g, "")}**`;
    }
    return bulletClean;
  });

  const renderSegmentWithLinks = (
    segment: string,
    isBold: boolean,
    keyPrefix: string,
  ): React.ReactNode[] => {
    // Strip any stray unclosed single asterisks
    const cleanSegment = segment.replace(/\*/g, "");
    const parts = cleanSegment.split(COMBINED_PAGE_REGEX);

    return parts.map((part, idx) => {
      if (!part) return null;
      const rule = findMatchingRule(part);
      const canClick = rule && (userRole === "admin" || !rule.adminOnly);

      if (rule && canClick) {
        return (
          <button
            key={`${keyPrefix}-link-${idx}`}
            type="button"
            onClick={() => redirectToTab(rule)}
            className="inline cursor-pointer underline decoration-2 underline-offset-2 font-semibold text-amber-600 dark:text-amber-300 hover:text-amber-700 dark:hover:text-amber-200 transition-colors text-left"
          >
            {part}
          </button>
        );
      }

      if (isBold) {
        return (
          <strong
            key={`${keyPrefix}-bold-${idx}`}
            className="font-bold text-slate-900 dark:text-white"
          >
            {part}
          </strong>
        );
      }

      return (
        <React.Fragment key={`${keyPrefix}-txt-${idx}`}>{part}</React.Fragment>
      );
    });
  };

  return (
    <div className="space-y-1.5 leading-relaxed">
      {normalizedLines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={`sp-${lineIdx}`} className="h-1" />;
        }

        // Split by **bold** tokens
        const boldParts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <div key={`ln-${lineIdx}`}>
            {boldParts.map((chunk, chunkIdx) => {
              if (!chunk) return null;
              if (
                chunk.startsWith("**") &&
                chunk.endsWith("**") &&
                chunk.length > 4
              ) {
                const inner = chunk.slice(2, -2);
                return (
                  <React.Fragment key={`b-${lineIdx}-${chunkIdx}`}>
                    {renderSegmentWithLinks(
                      inner,
                      true,
                      `b-${lineIdx}-${chunkIdx}`,
                    )}
                  </React.Fragment>
                );
              }
              return (
                <React.Fragment key={`n-${lineIdx}-${chunkIdx}`}>
                  {renderSegmentWithLinks(
                    chunk,
                    false,
                    `n-${lineIdx}-${chunkIdx}`,
                  )}
                </React.Fragment>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

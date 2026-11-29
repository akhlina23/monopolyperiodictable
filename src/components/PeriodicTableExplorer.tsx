import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BoardColorMode,
  ChemicalElement,
  TemperatureUnit,
} from '../types/game';
import { HubLaunchIntent } from '../types/hub';
import {
  CATEGORY_COLORS,
  ELEMENTS_BY_ID,
  ELEMENTS_LIST,
  getStateAtTemperature,
} from '../engine/gameEngine';
import {
  CHEMICAL_CATEGORIES,
  GROUP_TRADITIONAL_LABELS,
  MATTER_STATE_META,
} from '../data/categories';
import { convertCelsiusToUnit, convertUnitToCelsius } from '../data/elements';
import { ElementInspectorPanel } from './element-panel/ElementInspectorPanel';
import { ElementDossierSection } from './element-panel/ElementDossierSection';
import { DossierLanguage } from '../data/elementDossier';
import { OrbitalVisualizer3D } from './electron-visualization/OrbitalVisualizer3D';
import { IsotopeViewer } from './isotope-viewer/IsotopeViewer';
import { CompoundExplorer } from './compound-explorer/CompoundExplorer';
import { ChemistryMaterialModule } from './chemistry-material/ChemistryMaterialModule';
import { FlameTestModal } from './chemistry-tools/FlameTestModal';
import { BondBuilderModal } from './chemistry-tools/BondBuilderModal';
import { ElementComparatorModal } from './chemistry-tools/ElementComparatorModal';
import { AtomicSpectrumModal } from './chemistry-tools/AtomicSpectrumModal';
import { MolarMassCalculatorModal } from './chemistry-tools/MolarMassCalculatorModal';
import { EverydayReactionsLab } from './chemistry-tools/EverydayReactionsLab';
import { NuclearLabModal } from './chemistry-tools/nuclear/NuclearLabModal';
import { MysterySubstanceLab } from './chemistry-tools/MysterySubstanceLab';
import { TitrationLab3D } from './chemistry-tools/TitrationLab3D';
import { PhaseChamberLab } from './chemistry-tools/PhaseChamberLab';
import { RadiometricDatingLab } from './chemistry-tools/RadiometricDatingLab';
import {
  BlindChallengeFeedback,
  BlindPeriodicChallengeHud,
} from './chemistry-tools/BlindPeriodicChallengeHud';
import {
  BlindChallengeScope,
  computeBlindChallengePoints,
  getBlindChallengeScopeElements,
  matchesElementGuess,
} from './chemistry-tools/chemistryToolsData';
import {
  Atom,
  BarChart3,
  BookOpen,
  Brain,
  Calculator,
  ChevronDown,
  Flame,
  FlaskConical,
  Gauge,
  Layers,
  Link2,
  Lock,
  Minus,
  Plus,
  Radiation,
  Radio,
  RotateCcw,
  Scale,
  Search,
  SearchCheck,
  Sparkles,
  TestTube2,
  Thermometer,
  Waves,
  Wrench,
  X,
} from 'lucide-react';

export type ExplorerTab = 'properties' | 'electrons' | 'isotopes' | 'compounds' | 'materi';
export type HeatmapMetric = 'none' | 'electronegativity' | 'meltingPointC' | 'ionizationEnergyEv' | 'atomicRadiusPm';

interface PeriodicTableExplorerProps {
  selectedElement: ChemicalElement;
  onSelectElement: (element: ChemicalElement) => void;
  onFocusOnBoard?: (atomicNumber: number) => void;
  temperatureC: number;
  onTemperatureChange: (tempC: number) => void;
  colorMode: BoardColorMode;
  onColorModeChange: (mode: BoardColorMode) => void;
  selectedBoardElementId?: number | null;
  launchIntent?: HubLaunchIntent | null;
  onLaunchIntentHandled?: () => void;
  onActiveCategoryChange?: (categoryId: string | null) => void;
  onHeavy3DChange?: (isHeavy3D: boolean) => void;
}

export interface PeriodicTableHighlightParams {
  elements: ChemicalElement[];
  searchQuery: string;
  selectedCategoryFilter: string | null;
  selectedGroupFilter: number | null;
  periodFilter: string;
  blockFilter: string;
  hoveredGroup: number | null;
  hoveredPeriod: number | null;
  hoveredSeries: 'Lantanida' | 'Aktinida' | null;
}

export interface PeriodicTableHighlightResult {
  matchedAtomicNumbers: Set<number> | null;
  isLanthanidePlaceholderDimmed: boolean;
  isActinidePlaceholderDimmed: boolean;
  hasLockedFilter: boolean;
  isPreviewActive: boolean;
}

export function computePeriodicTableHighlights({
  elements,
  searchQuery,
  selectedCategoryFilter,
  selectedGroupFilter,
  periodFilter,
  blockFilter,
  hoveredGroup,
  hoveredPeriod,
  hoveredSeries,
}: PeriodicTableHighlightParams): PeriodicTableHighlightResult {
  const q = searchQuery.toLowerCase().trim();
  const hasLockedFilter = Boolean(
    q ||
      selectedCategoryFilter ||
      selectedGroupFilter !== null ||
      periodFilter !== 'all' ||
      blockFilter !== 'all'
  );
  const isPreviewActive =
    hoveredGroup !== null || hoveredPeriod !== null || hoveredSeries !== null;

  if (isPreviewActive) {
    const match = new Set<number>();
    if (hoveredGroup !== null) {
      elements.forEach((el) => {
        if (el.groupNumber === hoveredGroup) match.add(el.atomicNumber);
      });
      return {
        matchedAtomicNumbers: match,
        isLanthanidePlaceholderDimmed: hoveredGroup !== 3,
        isActinidePlaceholderDimmed: hoveredGroup !== 3,
        hasLockedFilter,
        isPreviewActive: true,
      };
    }

    if (hoveredPeriod !== null) {
      elements.forEach((el) => {
        if (el.period === hoveredPeriod) match.add(el.atomicNumber);
      });
      return {
        matchedAtomicNumbers: match,
        isLanthanidePlaceholderDimmed: hoveredPeriod !== 6,
        isActinidePlaceholderDimmed: hoveredPeriod !== 7,
        hasLockedFilter,
        isPreviewActive: true,
      };
    }

    if (hoveredSeries !== null) {
      elements.forEach((el) => {
        if (el.category === hoveredSeries) match.add(el.atomicNumber);
      });
      return {
        matchedAtomicNumbers: match,
        isLanthanidePlaceholderDimmed: hoveredSeries !== 'Lantanida',
        isActinidePlaceholderDimmed: hoveredSeries !== 'Aktinida',
        hasLockedFilter,
        isPreviewActive: true,
      };
    }
  }

  if (!hasLockedFilter) {
    return {
      matchedAtomicNumbers: null,
      isLanthanidePlaceholderDimmed: false,
      isActinidePlaceholderDimmed: false,
      hasLockedFilter: false,
      isPreviewActive: false,
    };
  }

  const matchesSearch = (el: ChemicalElement) =>
    !q ||
    el.nameEn.toLowerCase().includes(q) ||
    el.nameId.toLowerCase().includes(q) ||
    el.symbol.toLowerCase().includes(q) ||
    el.atomicNumber.toString() === q;

  const match = new Set<number>();
  let anyLanthanideMatchesSearch = !q;
  let anyActinideMatchesSearch = !q;

  elements.forEach((el) => {
    const searchOk = matchesSearch(el);
    if (el.isLanthanide && searchOk) anyLanthanideMatchesSearch = true;
    if (el.isActinide && searchOk) anyActinideMatchesSearch = true;

    const matchCat = !selectedCategoryFilter || el.category === selectedCategoryFilter;
    const matchGroup = selectedGroupFilter === null || el.groupNumber === selectedGroupFilter;
    const matchBlock = blockFilter === 'all' || el.block === blockFilter;
    const matchPeriod = periodFilter === 'all' || String(el.period) === periodFilter;
    if (searchOk && matchCat && matchGroup && matchBlock && matchPeriod) {
      match.add(el.atomicNumber);
    }
  });

  const laPlaceholderMatches =
    (selectedGroupFilter === null || selectedGroupFilter === 3) &&
    (periodFilter === 'all' || periodFilter === '6') &&
    (selectedCategoryFilter === null || selectedCategoryFilter === 'Lantanida') &&
    (blockFilter === 'all' || blockFilter === 'f') &&
    anyLanthanideMatchesSearch;

  const acPlaceholderMatches =
    (selectedGroupFilter === null || selectedGroupFilter === 3) &&
    (periodFilter === 'all' || periodFilter === '7') &&
    (selectedCategoryFilter === null || selectedCategoryFilter === 'Aktinida') &&
    (blockFilter === 'all' || blockFilter === 'f') &&
    anyActinideMatchesSearch;

  return {
    matchedAtomicNumbers: match,
    isLanthanidePlaceholderDimmed: !laPlaceholderMatches,
    isActinidePlaceholderDimmed: !acPlaceholderMatches,
    hasLockedFilter: true,
    isPreviewActive: false,
  };
}

export const PeriodicTableExplorer: React.FC<PeriodicTableExplorerProps> = ({
  selectedElement,
  onSelectElement,
  onFocusOnBoard,
  temperatureC,
  onTemperatureChange,
  colorMode,
  onColorModeChange,
  selectedBoardElementId,
  launchIntent = null,
  onLaunchIntentHandled,
  onActiveCategoryChange,
  onHeavy3DChange,
}) => {
  const [hoveredElement, setHoveredElement] = useState<ChemicalElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<ExplorerTab>('properties');
  const [tempUnit, setTempUnit] = useState<TemperatureUnit>('C');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null);
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<number | null>(null);
  const [blockFilter, setBlockFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [hoveredGroup, setHoveredGroup] = useState<number | null>(null);
  const [hoveredPeriod, setHoveredPeriod] = useState<number | null>(null);
  const [hoveredSeries, setHoveredSeries] = useState<'Lantanida' | 'Aktinida' | null>(null);
  const [heatmapMetric, setHeatmapMetric] = useState<HeatmapMetric>('none');
  const [dossierLang, setDossierLang] = useState<DossierLanguage>('id');
  const [activeToolModal, setActiveToolModal] = useState<
    | 'none'
    | 'flame'
    | 'bond'
    | 'compare'
    | 'spectrum'
    | 'molar_mass'
    | 'everyday_reactions'
    | 'nuclear_lab'
    | 'mystery_lab'
    | 'titration_3d'
    | 'phase_chamber'
    | 'radiometric_lab'
  >('none');
  const [molarMassInitialFormula, setMolarMassInitialFormula] = useState<string | null>(null);
  const [focusedCompoundId, setFocusedCompoundId] = useState<string | null>(null);
  const [nuclearInitialSubTab, setNuclearInitialSubTab] = useState<'fusion' | 'pltn'>('fusion');
  const [isLabToolsMenuOpen, setIsLabToolsMenuOpen] = useState(false);
  const labToolsMenuRef = useRef<HTMLDivElement | null>(null);
  const labToolsPortalRef = useRef<HTMLDivElement | null>(null);
  const [labToolsPos, setLabToolsPos] = useState<{ top: number; left: number } | null>(null);

  const [isHeatmapMenuOpen, setIsHeatmapMenuOpen] = useState(false);
  const heatmapMenuRef = useRef<HTMLDivElement | null>(null);
  const heatmapPortalRef = useRef<HTMLDivElement | null>(null);
  const [heatmapPos, setHeatmapPos] = useState<{ top: number; left: number } | null>(null);

  const [isVirtualLabsMenuOpen, setIsVirtualLabsMenuOpen] = useState(false);
  const virtualLabsMenuRef = useRef<HTMLDivElement | null>(null);
  const virtualLabsPortalRef = useRef<HTMLDivElement | null>(null);
  const [virtualLabsPos, setVirtualLabsPos] = useState<{ top: number; left: number } | null>(null);

  // Consume deep-link launch intents from the Nexus Science Hub search or Quick Launch strip
  useEffect(() => {
    if (!launchIntent) return;

    if (launchIntent.elementAtomicNumber && ELEMENTS_BY_ID[launchIntent.elementAtomicNumber]) {
      onSelectElement(ELEMENTS_BY_ID[launchIntent.elementAtomicNumber]);
      setActiveTab(launchIntent.chemistryTab ?? 'properties');
      setSelectedCategoryFilter(null);
      setSelectedGroupFilter(null);
      setPeriodFilter('all');
      setBlockFilter('all');
      setSearchQuery('');
      setActiveToolModal('none');
    } else if (launchIntent.compoundId) {
      setFocusedCompoundId(launchIntent.compoundId);
      setActiveTab('compounds');
      setActiveToolModal('none');
    } else if (launchIntent.chemistryTool) {
      if (launchIntent.chemistryTool === 'nuclear_fusion') {
        setNuclearInitialSubTab('fusion');
        setActiveToolModal('nuclear_lab');
      } else if (launchIntent.chemistryTool === 'nuclear_pltn') {
        setNuclearInitialSubTab('pltn');
        setActiveToolModal('nuclear_lab');
      } else {
        setActiveToolModal(launchIntent.chemistryTool);
      }
    } else if (launchIntent.chemistryTab) {
      setActiveTab(launchIntent.chemistryTab);
    }

    onLaunchIntentHandled?.();
  }, [launchIntent, onSelectElement, onLaunchIntentHandled]);

  // Sync active SPU category filter / hovered / selected element category to global adaptive fluid background
  useEffect(() => {
    const activeCat =
      selectedCategoryFilter ?? hoveredElement?.category ?? selectedElement.category ?? null;
    onActiveCategoryChange?.(activeCat);
  }, [selectedCategoryFilter, hoveredElement, selectedElement.category, onActiveCategoryChange]);

  // Report heavy 3D WebGL activity so the root fluid background engages GPU Performance Guard
  useEffect(() => {
    const isHeavy3D =
      activeTab === 'electrons' ||
      activeTab === 'compounds' ||
      activeToolModal === 'nuclear_lab' ||
      activeToolModal === 'mystery_lab' ||
      activeToolModal === 'titration_3d' ||
      activeToolModal === 'phase_chamber' ||
      activeToolModal === 'radiometric_lab' ||
      activeToolModal === 'everyday_reactions';
    onHeavy3DChange?.(isHeavy3D);
    return () => {
      onHeavy3DChange?.(false);
    };
  }, [activeTab, activeToolModal, onHeavy3DChange]);

  // Blind Periodic Table Memory Challenge ("Tantangan SPU") State — default scope: all 118 elements
  const [isBlindChallengeActive, setIsBlindChallengeActive] = useState(false);
  const [blindScope, setBlindScope] = useState<BlindChallengeScope>('all');
  const [blindUnlockedSet, setBlindUnlockedSet] = useState<Set<number>>(() => new Set());
  const [blindRevealedSet, setBlindRevealedSet] = useState<Set<number>>(() => new Set());
  const [blindTargetZ, setBlindTargetZ] = useState<number | null>(null);
  const [blindGuessInput, setBlindGuessInput] = useState('');
  const [blindScore, setBlindScore] = useState(0);
  const [blindStreak, setBlindStreak] = useState(0);
  const [blindAttempts, setBlindAttempts] = useState(0);
  const [blindCorrectCount, setBlindCorrectCount] = useState(0);
  const [blindHintUsed, setBlindHintUsed] = useState(false);
  const [blindFeedback, setBlindFeedback] = useState<BlindChallengeFeedback | null>(null);
  const [lastUnlockedZ, setLastUnlockedZ] = useState<number | null>(null);

  const computeAnchoredPortalPos = useCallback(
    (anchorEl: HTMLElement | null, menuWidth: number, menuMaxHeight = 420): { top: number; left: number } | null => {
      if (!anchorEl) return null;
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;
      // Align right edge with trigger when near right half, clamped cleanly inside viewport
      const preferredLeft = rect.right - menuWidth;
      const left = Math.max(margin, Math.min(vw - menuWidth - margin, preferredLeft));
      const spaceBelow = vh - rect.bottom - margin;
      const top =
        spaceBelow < 180 && rect.top > spaceBelow
          ? Math.max(margin, rect.top - Math.min(menuMaxHeight, rect.top - margin) - 6)
          : Math.min(vh - 120, rect.bottom + 6);
      return { top, left };
    },
    []
  );

  // Sync portal dropdown positions on open, scroll (capture), and resize + outside-click & Escape dismissal
  useEffect(() => {
    if (!isLabToolsMenuOpen && !isHeatmapMenuOpen && !isVirtualLabsMenuOpen) return;

    const updatePositions = () => {
      if (isLabToolsMenuOpen) {
        setLabToolsPos(computeAnchoredPortalPos(labToolsMenuRef.current, 268, 460));
      }
      if (isHeatmapMenuOpen) {
        setHeatmapPos(computeAnchoredPortalPos(heatmapMenuRef.current, 232, 260));
      }
      if (isVirtualLabsMenuOpen) {
        setVirtualLabsPos(computeAnchoredPortalPos(virtualLabsMenuRef.current, 268, 260));
      }
    };

    updatePositions();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isLabToolsMenuOpen &&
        !labToolsMenuRef.current?.contains(target) &&
        !labToolsPortalRef.current?.contains(target)
      ) {
        setIsLabToolsMenuOpen(false);
      }
      if (
        isHeatmapMenuOpen &&
        !heatmapMenuRef.current?.contains(target) &&
        !heatmapPortalRef.current?.contains(target)
      ) {
        setIsHeatmapMenuOpen(false);
      }
      if (
        isVirtualLabsMenuOpen &&
        !virtualLabsMenuRef.current?.contains(target) &&
        !virtualLabsPortalRef.current?.contains(target)
      ) {
        setIsVirtualLabsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLabToolsMenuOpen(false);
        setIsHeatmapMenuOpen(false);
        setIsVirtualLabsMenuOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePositions);
    window.addEventListener('scroll', updatePositions, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePositions);
      window.removeEventListener('scroll', updatePositions, true);
    };
  }, [isLabToolsMenuOpen, isHeatmapMenuOpen, isVirtualLabsMenuOpen, computeAnchoredPortalPos]);

  // Clear emerald unlock pulse highlight after brief animation
  useEffect(() => {
    if (lastUnlockedZ === null) return;
    const timer = window.setTimeout(() => setLastUnlockedZ(null), 1500);
    return () => window.clearTimeout(timer);
  }, [lastUnlockedZ]);

  const blindScopeElements = useMemo(
    () => getBlindChallengeScopeElements(blindScope),
    [blindScope]
  );

  const blindScopeZSet = useMemo(
    () => new Set(blindScopeElements.map((el) => el.atomicNumber)),
    [blindScopeElements]
  );

  const pickRandomLockedZ = (
    scopeElements: ChemicalElement[],
    unlocked: Set<number>,
    excludeZ?: number | null
  ): number | null => {
    const remaining = scopeElements.filter((el) => !unlocked.has(el.atomicNumber));
    if (remaining.length === 0) return null;
    const pool =
      excludeZ && remaining.length > 1
        ? remaining.filter((el) => el.atomicNumber !== excludeZ)
        : remaining;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return chosen ? chosen.atomicNumber : null;
  };

  const resetBlindChallengeForScope = (nextScope: BlindChallengeScope) => {
    const scopeEls = getBlindChallengeScopeElements(nextScope);
    const freshUnlocked = new Set<number>();
    setBlindScope(nextScope);
    setBlindUnlockedSet(freshUnlocked);
    setBlindRevealedSet(new Set());
    setBlindScore(0);
    setBlindStreak(0);
    setBlindAttempts(0);
    setBlindCorrectCount(0);
    setBlindHintUsed(false);
    setBlindGuessInput('');
    setBlindFeedback(null);
    setLastUnlockedZ(null);
    setBlindTargetZ(pickRandomLockedZ(scopeEls, freshUnlocked));
  };

  const handleToggleBlindChallenge = () => {
    setIsLabToolsMenuOpen(false);
    if (isBlindChallengeActive) {
      setIsBlindChallengeActive(false);
      return;
    }
    setActiveTab('properties');
    setHoveredElement(null);
    setSelectedCategoryFilter(null);
    setSelectedGroupFilter(null);
    setPeriodFilter('all');
    setBlockFilter('all');
    setSearchQuery('');
    setIsBlindChallengeActive(true);
    if (blindTargetZ === null) {
      resetBlindChallengeForScope(blindScope);
    }
  };

  const blindTargetElement =
    blindTargetZ !== null ? ELEMENTS_BY_ID[blindTargetZ] ?? null : null;

  const blindAccuracyPercent =
    blindAttempts > 0 ? Math.round((blindCorrectCount / blindAttempts) * 100) : 0;

  const handleSubmitBlindGuess = () => {
    if (!blindTargetElement) return;
    const trimmed = blindGuessInput.trim();
    if (!trimmed) return;

    const isCorrect = matchesElementGuess(blindTargetElement, trimmed);
    setBlindAttempts((n) => n + 1);

    if (isCorrect) {
      const earned = computeBlindChallengePoints(blindStreak, blindHintUsed);
      const nextUnlocked = new Set(blindUnlockedSet);
      nextUnlocked.add(blindTargetElement.atomicNumber);

      setBlindScore((s) => s + earned);
      setBlindStreak((st) => st + 1);
      setBlindCorrectCount((c) => c + 1);
      setBlindUnlockedSet(nextUnlocked);
      setLastUnlockedZ(blindTargetElement.atomicNumber);
      setBlindGuessInput('');
      setBlindHintUsed(false);
      setBlindFeedback({
        type: 'correct',
        message: `Benar! ${blindTargetElement.nameId} (${blindTargetElement.symbol}, Z=${blindTargetElement.atomicNumber}) · +${earned} poin${blindHintUsed ? ' (Hint 50%)' : ''}`,
      });
      onSelectElement(blindTargetElement);
      setBlindTargetZ(pickRandomLockedZ(blindScopeElements, nextUnlocked));
    } else {
      setBlindStreak(0);
      setBlindFeedback({
        type: 'wrong',
        message: `"${trimmed}" belum tepat untuk Z = ${blindTargetElement.atomicNumber}. Streak direset — coba lagi atau klik Hint.`,
      });
    }
  };

  const handleRevealBlindAnswer = () => {
    if (!blindTargetElement) return;
    const nextUnlocked = new Set(blindUnlockedSet);
    nextUnlocked.add(blindTargetElement.atomicNumber);
    const nextRevealed = new Set(blindRevealedSet);
    nextRevealed.add(blindTargetElement.atomicNumber);

    setBlindUnlockedSet(nextUnlocked);
    setBlindRevealedSet(nextRevealed);
    setBlindStreak(0);
    setLastUnlockedZ(blindTargetElement.atomicNumber);
    setBlindGuessInput('');
    setBlindHintUsed(false);
    setBlindFeedback({
      type: 'revealed',
      message: `Jawaban dibuka: ${blindTargetElement.nameId} (${blindTargetElement.symbol}, Z=${blindTargetElement.atomicNumber}) · Streak direset ke 0.`,
    });
    onSelectElement(blindTargetElement);
    setBlindTargetZ(pickRandomLockedZ(blindScopeElements, nextUnlocked));
  };

  const handleSkipBlindTarget = () => {
    const nextZ = pickRandomLockedZ(blindScopeElements, blindUnlockedSet, blindTargetZ);
    setBlindTargetZ(nextZ);
    setBlindHintUsed(false);
    setBlindGuessInput('');
    setBlindFeedback(null);
  };

  const openMolarMassCalculator = (formula?: string | null) => {
    setMolarMassInitialFormula(formula ?? null);
    setIsLabToolsMenuOpen(false);
    setActiveToolModal('molar_mass');
  };

  const { gridMap, lanthanides, actinides } = useMemo(() => {
    const map: Record<string, ChemicalElement> = {};
    const la: ChemicalElement[] = [];
    const ac: ChemicalElement[] = [];

    ELEMENTS_LIST.forEach((el) => {
      if (el.atomicNumber >= 57 && el.atomicNumber <= 71) {
        la.push(el);
      } else if (el.atomicNumber >= 89 && el.atomicNumber <= 103) {
        ac.push(el);
      } else if (el.period && el.groupNumber) {
        map[`${el.period}-${el.groupNumber}`] = el;
      }
    });

    la.sort((a, b) => a.atomicNumber - b.atomicNumber);
    ac.sort((a, b) => a.atomicNumber - b.atomicNumber);
    return { gridMap: map, lanthanides: la, actinides: ac };
  }, []);

  const highlightState = useMemo(
    () =>
      computePeriodicTableHighlights({
        elements: ELEMENTS_LIST,
        searchQuery,
        selectedCategoryFilter,
        selectedGroupFilter,
        periodFilter,
        blockFilter,
        hoveredGroup,
        hoveredPeriod,
        hoveredSeries,
      }),
    [
      searchQuery,
      selectedCategoryFilter,
      selectedGroupFilter,
      periodFilter,
      blockFilter,
      hoveredGroup,
      hoveredPeriod,
      hoveredSeries,
    ]
  );

  const filteredSet = highlightState.matchedAtomicNumbers;

  const handleClearAllFilters = () => {
    setSelectedCategoryFilter(null);
    setSelectedGroupFilter(null);
    setPeriodFilter('all');
    setBlockFilter('all');
    setSearchQuery('');
  };

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (selectedGroupFilter !== null) {
      parts.push(`Group ${selectedGroupFilter} (${GROUP_TRADITIONAL_LABELS[selectedGroupFilter]})`);
    }
    if (periodFilter !== 'all') {
      parts.push(`Period ${periodFilter}`);
    }
    if (selectedCategoryFilter) {
      const cat = CHEMICAL_CATEGORIES.find((c) => c.id === selectedCategoryFilter);
      parts.push(cat ? cat.nameEn : selectedCategoryFilter);
    }
    if (blockFilter !== 'all') {
      parts.push(`${blockFilter}-block`);
    }
    if (searchQuery.trim()) {
      parts.push(`"${searchQuery.trim()}"`);
    }
    return parts.join(' · ');
  }, [selectedGroupFilter, periodFilter, selectedCategoryFilter, blockFilter, searchQuery]);

  const heatmapRange = useMemo(() => {
    if (heatmapMetric === 'none') return null;
    const vals = ELEMENTS_LIST.map((e) => e[heatmapMetric]).filter(
      (v): v is number => typeof v === 'number' && !Number.isNaN(v)
    );
    return {
      min: Math.min(...vals),
      max: Math.max(...vals),
    };
  }, [heatmapMetric]);

  const getHeatmapStyle = (el: ChemicalElement): { bg: string; border: string } | null => {
    if (heatmapMetric === 'none' || !heatmapRange) return null;
    const val = el[heatmapMetric];
    if (typeof val !== 'number' || Number.isNaN(val)) {
      return { bg: '#1B1C24', border: '#343946' };
    }
    const norm = Math.max(0, Math.min(1, (val - heatmapRange.min) / Math.max(0.001, heatmapRange.max - heatmapRange.min)));
    const hue = Math.round(230 - norm * 200); // Cobalt Blue -> Warm Sunrise Orange/Red
    return {
      bg: `hsl(${hue}, 62%, ${20 + Math.round(norm * 20)}%)`,
      border: `hsl(${hue}, 82%, 56%)`,
    };
  };

  const displayEl = hoveredElement || selectedElement;
  const displayTempValue = convertCelsiusToUnit(temperatureC, tempUnit);

  const handleNumericTempInput = (raw: string) => {
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return;
    const nextC = Math.max(-273.15, Math.min(6000, convertUnitToCelsius(parsed, tempUnit)));
    onTemperatureChange(Math.round(nextC));
  };

  const handleGridKeyDown = (e: React.KeyboardEvent, z: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = ELEMENTS_BY_ID[Math.min(118, z + 1)];
      if (next) onSelectElement(next);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = ELEMENTS_BY_ID[Math.max(1, z - 1)];
      if (prev) onSelectElement(prev);
    }
  };

  const renderElementCell = (element: ChemicalElement) => {
    const inBlindScope = blindScopeZSet.has(element.atomicNumber);
    const isBlindLocked =
      isBlindChallengeActive && inBlindScope && !blindUnlockedSet.has(element.atomicNumber);
    const isBlindOutOfScope = isBlindChallengeActive && !inBlindScope;
    const isBlindTarget = isBlindLocked && blindTargetZ === element.atomicNumber;
    const isJustUnlocked = isBlindChallengeActive && lastUnlockedZ === element.atomicNumber;
    const isRevealedViaButton =
      isBlindChallengeActive && blindRevealedSet.has(element.atomicNumber);

    const isSelected = !isBlindChallengeActive && selectedElement.atomicNumber === element.atomicNumber;
    const isBoardTarget = !isBlindChallengeActive && selectedBoardElementId === element.atomicNumber;
    const isDimmed =
      isBlindOutOfScope || (!isBlindChallengeActive && filteredSet !== null && !filteredSet.has(element.atomicNumber));
    const catColors = CATEGORY_COLORS[element.category || 'Lainnya'] || CATEGORY_COLORS['Lainnya'];
    const curState = getStateAtTemperature(element, temperatureC);
    const stateMeta = MATTER_STATE_META[curState];
    const heatStyle = isBlindChallengeActive ? null : getHeatmapStyle(element);

    const bgColor = isBlindLocked
      ? isBlindTarget
        ? '#261D0B'
        : '#0D101A'
      : isDimmed
      ? '#121218'
      : heatStyle
      ? heatStyle.bg
      : colorMode === 'state'
      ? stateMeta.bgHex
      : catColors.bg;

    const borderColor = isBlindTarget
      ? '#FBBF24'
      : isJustUnlocked
      ? '#10B981'
      : isBlindLocked
      ? catColors.border
      : isSelected
      ? '#FF8733'
      : isDimmed
      ? 'rgba(255,255,255,0.05)'
      : heatStyle
      ? heatStyle.border
      : colorMode === 'state'
      ? stateMeta.borderHex
      : catColors.border;

    const symbolColor = isDimmed
      ? '#4B5563'
      : colorMode === 'state' && !heatStyle
      ? stateMeta.textHex
      : '#F4F1EA';

    const handleCellClick = () => {
      if (isBlindChallengeActive) {
        if (isBlindLocked) {
          setBlindTargetZ(element.atomicNumber);
          setBlindHintUsed(false);
          setBlindGuessInput('');
          setBlindFeedback(null);
          return;
        }
        if (inBlindScope) {
          onSelectElement(element);
        }
        return;
      }
      onSelectElement(element);
    };

    return (
      <button
        key={element.atomicNumber}
        type="button"
        onClick={handleCellClick}
        onKeyDown={(e) => {
          if (!isBlindChallengeActive) handleGridKeyDown(e, element.atomicNumber);
        }}
        onMouseEnter={() => {
          if (!isBlindChallengeActive) setHoveredElement(element);
        }}
        onMouseLeave={() => {
          if (!isBlindChallengeActive) setHoveredElement(null);
        }}
        style={{
          backgroundColor: bgColor,
          borderColor,
        }}
        aria-label={
          isBlindLocked
            ? `Unsur terkunci nomor atom ${element.atomicNumber}`
            : `${element.atomicNumber} ${element.symbol} ${element.nameId}`
        }
        className={`relative cursor-pointer transition-all duration-150 flex flex-col justify-between p-1 border rounded-md select-none text-left min-w-0 overflow-hidden ${
          isBlindTarget
            ? 'ring-2 ring-[#FBBF24] z-20 scale-[1.09] shadow-[0_0_16px_rgba(251,191,36,0.45)]'
            : isJustUnlocked
            ? 'ring-2 ring-[#10B981] z-20 scale-[1.08] shadow-[0_0_18px_rgba(16,185,129,0.55)]'
            : isSelected
            ? 'ring-2 ring-[#FF8733] z-20 scale-[1.07] shadow-lg'
            : isBoardTarget
            ? 'ring-2 ring-[#286BFF] z-10'
            : isDimmed
            ? 'opacity-25'
            : isBlindLocked
            ? 'hover:scale-[1.07] hover:z-20 hover:border-[#FBBF24]/80'
            : 'hover:scale-[1.08] hover:z-20 hover:border-white/50'
        }`}
      >
        <div
          className={`flex items-center justify-between w-full leading-none transition-opacity duration-150 ${
            isSelected && isDimmed ? 'opacity-45' : ''
          }`}
        >
          <span
            className={`font-mono text-[8px] font-bold tabular-nums ${
              isBlindTarget ? 'text-[#FBBF24]' : 'text-[#A6A9B7]'
            }`}
          >
            {element.atomicNumber}
          </span>
          {isBlindLocked ? (
            <Lock
              className={`w-2 h-2 shrink-0 ${
                isBlindTarget ? 'text-[#FBBF24]' : 'text-[#64748B]'
              }`}
              aria-hidden="true"
            />
          ) : (
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{
                backgroundColor: isRevealedViaButton ? '#F59E0B' : stateMeta.hex,
              }}
              title={
                isRevealedViaButton
                  ? 'Dibuka lewat Buka Jawaban'
                  : `State at ${temperatureC}°C: ${stateMeta.label}`
              }
            />
          )}
        </div>

        {isBlindLocked ? (
          <>
            <div
              className={`font-mono text-[13px] font-extrabold leading-tight text-center my-0.5 ${
                isBlindTarget ? 'text-[#FBBF24]' : 'text-[#475569]'
              }`}
            >
              ?
            </div>
            <div className="h-[13px]" aria-hidden="true" />
          </>
        ) : (
          <>
            <div
              className="font-display text-[13px] font-bold leading-tight tracking-tight truncate transition-colors duration-150"
              style={{ color: symbolColor }}
            >
              {element.symbol}
            </div>

            <div
              className={`text-[7px] font-medium text-[#D1D5DB]/90 leading-none truncate w-full transition-opacity duration-150 ${
                isSelected && isDimmed ? 'opacity-45' : ''
              }`}
            >
              {element.nameEn}
            </div>
            <div
              className={`font-mono text-[6.5px] text-[#A6A9B7] leading-none truncate w-full tabular-nums mt-0.5 transition-opacity duration-150 ${
                isSelected && isDimmed ? 'opacity-45' : ''
              }`}
            >
              {element.atomicMassDisplay}
            </div>
          </>
        )}
      </button>
    );
  };

  const hasInline3DCanvas = activeTab === 'electrons' || activeTab === 'compounds';

  return (
    <div
      className={`relative w-full h-full flex flex-col rounded-2xl overflow-hidden text-[#F4F1EA] p-2 sm:p-3 border border-white/12 ${
        hasInline3DCanvas ? 'bg-slate-950/65' : 'bg-slate-950/60 backdrop-blur-md'
      }`}
    >
      <div className="relative z-10 flex-1 flex flex-col gap-3 min-h-0">
      {/* Top Ptable Header Bar: Tabs + Search + Temperature Simulation */}
      <div className="relative z-30 bg-slate-950/65 backdrop-blur-md border border-white/12 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* 5 Navigation Tabs */}
        <div className="flex items-center bg-[#09090D] p-1 rounded-lg border border-white/10 gap-1 flex-wrap">
          {[
            { id: 'properties', label: 'Properties', icon: Layers },
            { id: 'electrons', label: 'Electrons', icon: Sparkles },
            { id: 'isotopes', label: 'Isotop / Isobar / Isoton', icon: Atom },
            { id: 'compounds', label: 'Compounds', icon: FlaskConical },
            { id: 'materi', label: 'Materi', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ExplorerTab)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#286BFF] text-white'
                    : 'text-[#A6A9B7] hover:text-white hover:bg-[#20222D]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Block/Period Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="relative min-w-[165px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A6A9B7]" />
            <input
              type="text"
              aria-label="Search elements"
              placeholder="Search symbol, EN/ID, Z..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-[#09090D] border border-white/10 text-[#F4F1EA] placeholder:text-[#A6A9B7]/60 focus:outline-none focus:border-[#286BFF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A6A9B7] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by block"
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-[#09090D] border border-white/10 text-[11px] font-mono text-[#F4F1EA]"
          >
            <option value="all">All Blocks</option>
            <option value="s">s-block</option>
            <option value="p">p-block</option>
            <option value="d">d-block</option>
            <option value="f">f-block</option>
          </select>

          <select
            aria-label="Filter by period"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-[#09090D] border border-white/10 text-[11px] font-mono text-[#F4F1EA]"
          >
            <option value="all">All Periods</option>
            {[1, 2, 3, 4, 5, 6, 7].map((p) => (
              <option key={p} value={String(p)}>
                Period {p}
              </option>
            ))}
          </select>
        </div>

        {/* Temperature Simulation Slider (Defaults to 0°C) */}
        <div className="flex flex-wrap items-center gap-2 bg-[#09090D] px-3 py-1.5 rounded-lg border border-white/10">
          <Thermometer className="w-4 h-4 text-[#FF8733] shrink-0" />
          <span className="text-[11px] font-semibold text-[#A6A9B7]">Temp:</span>

          <button
            type="button"
            aria-label="Decrease temperature"
            onClick={() => onTemperatureChange(Math.max(-273, temperatureC - 25))}
            className="p-1 rounded bg-[#20222D] hover:bg-[#343946] text-[#F4F1EA] cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>

          <input
            type="range"
            aria-label="Temperature simulation slider"
            min={-273}
            max={5000}
            step={5}
            value={temperatureC}
            onChange={(e) => onTemperatureChange(Number(e.target.value))}
            className="w-24 sm:w-32 h-1.5 rounded-lg cursor-pointer accent-[#FF8733]"
          />

          <button
            type="button"
            aria-label="Increase temperature"
            onClick={() => onTemperatureChange(Math.min(5000, temperatureC + 25))}
            className="p-1 rounded bg-[#20222D] hover:bg-[#343946] text-[#F4F1EA] cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>

          <input
            type="number"
            aria-label="Temperature numeric value"
            value={displayTempValue}
            onChange={(e) => handleNumericTempInput(e.target.value)}
            className="w-16 px-1.5 py-0.5 rounded bg-[#171820] border border-white/15 font-mono text-xs font-bold text-[#F4F1EA] text-right tabular-nums"
          />

          <div className="flex rounded bg-[#171820] border border-white/10 p-0.5 text-[10px] font-mono font-bold">
            {(['C', 'F', 'K'] as TemperatureUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setTempUnit(u)}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  tempUnit === u ? 'bg-[#7029FF] text-white' : 'text-[#A6A9B7] hover:text-white'
                }`}
              >
                {u === 'K' ? 'K' : `°${u}`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onTemperatureChange(0)}
            className="px-2 py-1 rounded bg-[#20222D] hover:bg-[#286BFF] border border-white/10 text-[10px] font-bold text-[#F4F1EA] flex items-center gap-1 cursor-pointer transition-colors"
            title="Reset temperature to 0°C"
          >
            <RotateCcw className="w-3 h-3" /> Reset Temperature
          </button>
        </div>

        {/* Color Mode & Heatmap Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-[#09090D] p-0.5 rounded-lg border border-white/10 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => {
                setHeatmapMetric('none');
                onColorModeChange('category');
              }}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                heatmapMetric === 'none' && colorMode === 'category'
                  ? 'bg-[#7029FF] text-white'
                  : 'text-[#A6A9B7] hover:text-white'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setHeatmapMetric('none');
                onColorModeChange('state');
              }}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                heatmapMetric === 'none' && colorMode === 'state'
                  ? 'bg-[#FF8733] text-[#09090D] font-bold'
                  : 'text-[#A6A9B7] hover:text-white'
              }`}
            >
              Matter States
            </button>
          </div>

          {/* Portal-Backed Heatmap Selector */}
          <div ref={heatmapMenuRef} className="relative">
            <button
              type="button"
              aria-label="Property trend heatmap"
              aria-haspopup="menu"
              aria-expanded={isHeatmapMenuOpen}
              onClick={() => {
                setIsLabToolsMenuOpen(false);
                setIsVirtualLabsMenuOpen(false);
                setIsHeatmapMenuOpen((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                isHeatmapMenuOpen || heatmapMetric !== 'none'
                  ? 'bg-[#0D1E19] border-[#32C48D]/70 text-[#F4F1EA]'
                  : 'bg-[#09090D] hover:bg-[#141824] border-white/10 hover:border-white/25 text-[#F4F1EA]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#32C48D] shrink-0" />
              <span>
                {heatmapMetric === 'none'
                  ? 'Heatmap: Off'
                  : heatmapMetric === 'electronegativity'
                    ? 'Trend: Electronegativity'
                    : heatmapMetric === 'meltingPointC'
                      ? 'Trend: Melting Point'
                      : heatmapMetric === 'ionizationEnergyEv'
                        ? 'Trend: Ionization Energy'
                        : 'Trend: Atomic Radius'}
              </span>
              <ChevronDown
                className={`w-3 h-3 text-[#94A3B8] transition-transform duration-150 ${
                  isHeatmapMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isHeatmapMenuOpen &&
              heatmapPos &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={heatmapPortalRef}
                  role="menu"
                  aria-label="Property trend heatmap menu"
                  style={{ top: `${heatmapPos.top}px`, left: `${heatmapPos.left}px`, width: '232px' }}
                  className="fixed z-[9999] rounded-xl bg-[#0D101B] border border-white/18 shadow-[0_22px_48px_rgba(0,0,0,0.72)] p-1.5 space-y-0.5 text-[#F4F1EA]"
                >
                  {(
                    [
                      { value: 'none', label: 'Heatmap: Off', sub: 'Warna kategori / wujud standar' },
                      { value: 'electronegativity', label: 'Trend: Electronegativity', sub: 'Skala Pauling (Fr → F)' },
                      { value: 'meltingPointC', label: 'Trend: Melting Point', sub: 'Titik leleh (°C)' },
                      { value: 'ionizationEnergyEv', label: 'Trend: Ionization Energy', sub: 'Energi ionisasi pertama (eV)' },
                      { value: 'atomicRadiusPm', label: 'Trend: Atomic Radius', sub: 'Jari-jari atom empiris (pm)' },
                    ] as Array<{ value: HeatmapMetric; label: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeatmapMetric(opt.value);
                        setIsHeatmapMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                        heatmapMetric === opt.value
                          ? 'bg-[#32C48D]/20 border border-[#32C48D]/50 text-white'
                          : 'hover:bg-white/8 text-[#E2E8F0]'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] text-[#94A3B8]">{opt.sub}</div>
                    </button>
                  ))}
                </div>,
                document.body
              )}
          </div>

          {/* Grouped Research Lab Chemistry Tools Dropdown + Standalone Tantangan SPU Toggle */}
          <div className="flex items-center gap-1.5 pl-1.5 border-l border-white/10">
            <div ref={labToolsMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isLabToolsMenuOpen}
                onClick={() => {
                  setIsHeatmapMenuOpen(false);
                  setIsVirtualLabsMenuOpen(false);
                  setIsLabToolsMenuOpen((v) => !v);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isLabToolsMenuOpen || activeToolModal !== 'none'
                    ? 'bg-[#1D1B35] border-[#A78BFA] text-white'
                    : 'bg-[#141726] hover:bg-[#1E2238] border-white/15 hover:border-white/35 text-[#E2E8F0]'
                }`}
                title="Buka menu alat laboratorium kimia interaktif"
              >
                <Wrench className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                <span>Lab Tools</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform duration-150 ${
                    isLabToolsMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isLabToolsMenuOpen &&
                labToolsPos &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={labToolsPortalRef}
                    role="menu"
                    aria-label="Menu Lab Tools Kimia"
                    style={{ top: `${labToolsPos.top}px`, left: `${labToolsPos.left}px`, width: '268px' }}
                    className="fixed z-[9999] max-h-[76vh] overflow-y-auto rounded-xl bg-[#0D101B] border border-white/18 shadow-[0_24px_56px_rgba(0,0,0,0.78)] p-1.5 space-y-0.5 text-[#F4F1EA]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('flame');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#1A1314] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Flame className="w-4 h-4 text-[#FF8733] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Uji Nyala Api</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          18 unsur uji nyala &amp; emisi Bunsen
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('spectrum');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#17122B] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Waves className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Spektrum Atom</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          22 unsur · Emisi &amp; Absorpsi 380–750 nm
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openMolarMassCalculator(null)}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#101D2B] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Calculator className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Kalkulator Mr</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Massa molar, % komposisi &amp; konverter mol
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('bond');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#101928] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Link2 className="w-4 h-4 text-[#60A5FA] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Simulasi Ikatan</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Prediksi ikatan ionik, kovalen &amp; Lewis
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('compare');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#0F1E1A] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Scale className="w-4 h-4 text-[#32C48D] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Bandingkan Unsur</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Komparasi sifat periodik dua unsur
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('everyday_reactions');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#1E1510] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <FlaskConical className="w-4 h-4 text-[#FF8733] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Reaksi Sehari-hari</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          20 simulasi reaksi 3D &amp; 2D interaktif
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('nuclear_lab');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#0E1E16] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Radiation className="w-4 h-4 text-[#4ADE80] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Nuclear Lab</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Simulasi Fusi Nuklir &amp; PLTN Interaktif
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('mystery_lab');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#0D1E2E] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <SearchCheck className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Detektif Kimia</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Identifikasi 18 sampel misterius via 5 uji lab
                        </div>
                      </div>
                    </button>

                    <div className="my-1 border-t border-white/10" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('titration_3d');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#231122] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <TestTube2 className="w-4 h-4 text-[#F472B6] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Titrasi Asam-Basa 3D</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Buret 3D presisi, kurva pH &amp; M₁V₁ = M₂V₂
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('phase_chamber');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#19122B] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Gauge className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Ruang Fase Ekstrem</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Diagram fase H₂O, CO₂, Fe &amp; ruang tekan 3D
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsLabToolsMenuOpen(false);
                        setActiveToolModal('radiometric_lab');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#0D2129] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Radio className="w-4 h-4 text-[#22D3EE] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Lab Waktu Paruh &amp; Fosil</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Geiger Counter, ¹⁴C / ²³⁸U &amp; klaster 100 atom 3D
                        </div>
                      </div>
                    </button>
                  </div>,
                  document.body
                )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsLabToolsMenuOpen(false);
                setIsHeatmapMenuOpen(false);
                setIsVirtualLabsMenuOpen(false);
                setActiveToolModal('everyday_reactions');
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                activeToolModal === 'everyday_reactions'
                  ? 'bg-[#FF8733] border-[#FDBA74] text-[#09090D]'
                  : 'bg-[#1A1310] hover:bg-[#271C15] border-[#FF8733]/40 hover:border-[#FF8733] text-[#FDBA74]'
              }`}
              title="Buka 20 simulasi reaksi kimia sehari-hari (3D & 2D)"
            >
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
              <span>Reaksi Sehari-hari</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLabToolsMenuOpen(false);
                setIsHeatmapMenuOpen(false);
                setIsVirtualLabsMenuOpen(false);
                setActiveToolModal('nuclear_lab');
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                activeToolModal === 'nuclear_lab'
                  ? 'bg-[#22C55E] border-[#86EFAC] text-[#09090D]'
                  : 'bg-[#0F1E16] hover:bg-[#162C20] border-[#22C55E]/40 hover:border-[#4ADE80] text-[#86EFAC]'
              }`}
              title="Buka Nuclear Lab: Fusi Nuklir (2D/3D) & PLTN Interaktif"
            >
              <Radiation className="w-3.5 h-3.5 shrink-0" />
              <span>Nuclear Lab</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLabToolsMenuOpen(false);
                setIsHeatmapMenuOpen(false);
                setIsVirtualLabsMenuOpen(false);
                setActiveToolModal('mystery_lab');
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                activeToolModal === 'mystery_lab'
                  ? 'bg-[#38BDF8] border-[#BAE6FD] text-[#09090D]'
                  : 'bg-[#0C1926] hover:bg-[#13263A] border-[#38BDF8]/40 hover:border-[#38BDF8] text-[#7DD3FC]'
              }`}
              title="Buka Mode Game Detektif Kimia (Lab Identifikasi Sampel Misterius)"
            >
              <SearchCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Detektif Kimia</span>
            </button>

            {/* Compact Virtual Labs 3D Quick-Switcher (Portal-Backed) */}
            <div ref={virtualLabsMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-expanded={isVirtualLabsMenuOpen}
                onClick={() => {
                  setIsLabToolsMenuOpen(false);
                  setIsHeatmapMenuOpen(false);
                  setIsVirtualLabsMenuOpen((v) => !v);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeToolModal === 'titration_3d' ||
                  activeToolModal === 'phase_chamber' ||
                  activeToolModal === 'radiometric_lab' ||
                  isVirtualLabsMenuOpen
                    ? 'bg-[#A78BFA] border-[#DDD6FE] text-[#09090D]'
                    : 'bg-[#17122B] hover:bg-[#231B40] border-[#A78BFA]/45 hover:border-[#A78BFA] text-[#DDD6FE]'
                }`}
                title="Buka Quick Switcher Lab Virtual 3D: Titrasi, Ruang Fase & Waktu Paruh"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Lab Virtual 3D</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${isVirtualLabsMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isVirtualLabsMenuOpen &&
                virtualLabsPos &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={virtualLabsPortalRef}
                    role="menu"
                    style={{
                      top: `${virtualLabsPos.top}px`,
                      left: `${virtualLabsPos.left}px`,
                      width: '268px',
                    }}
                    className="fixed z-[9999] rounded-xl bg-[#0D101D] border border-white/18 shadow-[0_24px_56px_rgba(0,0,0,0.78)] p-1.5 space-y-1 text-[#F4F1EA]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsVirtualLabsMenuOpen(false);
                        setActiveToolModal('titration_3d');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#231122] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <TestTube2 className="w-4 h-4 text-[#F472B6] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Titrasi Asam-Basa 3D</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Buret 3D, stopcock presisi &amp; kurva pH
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsVirtualLabsMenuOpen(false);
                        setActiveToolModal('phase_chamber');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#19122B] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Gauge className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Ruang Fase Ekstrem</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Titik tripel, es kering &amp; fluida superkritis
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsVirtualLabsMenuOpen(false);
                        setActiveToolModal('radiometric_lab');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#0D2129] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Radio className="w-4 h-4 text-[#22D3EE] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA]">Lab Waktu Paruh &amp; Fosil</div>
                        <div className="text-[10px] text-[#94A3B8] truncate">
                          Geiger Counter audio &amp; peluruhan ¹⁴C / ²³⁸U
                        </div>
                      </div>
                    </button>
                  </div>,
                  document.body
                )}
            </div>

            <button
              type="button"
              aria-pressed={isBlindChallengeActive}
              onClick={handleToggleBlindChallenge}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isBlindChallengeActive
                  ? 'bg-[#F59E0B] border-[#FBBF24] text-[#09090D]'
                  : 'bg-[#1D160C] hover:bg-[#2C200E] border-[#F59E0B]/40 hover:border-[#FBBF24] text-[#FDE68A]'
              }`}
              title="Aktifkan Mode Tantangan Hafalan SPU (Tabel Periodik Buta)"
            >
              <Brain className="w-3.5 h-3.5 shrink-0" />
              <span>Tantangan SPU</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Body */}
      {activeTab === 'properties' && (
        <div className="relative z-10 flex-1 flex flex-col gap-3 min-h-0">
          {isBlindChallengeActive && (
            <BlindPeriodicChallengeHud
              scope={blindScope}
              onScopeChange={(nextScope) => resetBlindChallengeForScope(nextScope)}
              targetElement={blindTargetElement}
              totalInScope={blindScopeElements.length}
              unlockedCount={blindUnlockedSet.size}
              score={blindScore}
              streak={blindStreak}
              accuracyPercent={blindAccuracyPercent}
              attempts={blindAttempts}
              hintUsed={blindHintUsed}
              guessInput={blindGuessInput}
              onGuessInputChange={setBlindGuessInput}
              onSubmitGuess={handleSubmitBlindGuess}
              onUseHint={() => setBlindHintUsed(true)}
              onRevealAnswer={handleRevealBlindAnswer}
              onSkipNext={handleSkipBlindTarget}
              onResetChallenge={() => resetBlindChallengeForScope(blindScope)}
              onExitChallenge={() => setIsBlindChallengeActive(false)}
              feedback={blindFeedback}
            />
          )}

          <div className="flex-1 flex flex-col xl:flex-row gap-3 min-h-0">
            {/* Left Dedicated Element Inspector (Anti-Leak Protected During Blind Challenge) */}
            <div className="w-full xl:w-64 shrink-0">
              {isBlindChallengeActive ? (
                <div className="h-full bg-[#10121B]/90 border border-[#F59E0B]/30 rounded-xl p-4 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#FBBF24] shrink-0" />
                      <h3 className="text-xs font-bold text-[#F4F1EA] uppercase tracking-wider">
                        Panel Inspeksi Terkunci
                      </h3>
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">
                      Mode <strong className="text-[#FDE68A]">Tantangan SPU</strong> menyembunyikan
                      identitas unsur yang belum tertebak agar tidak membocorkan jawaban.
                    </p>

                    {/* Progress Bar */}
                    <div className="space-y-1.5 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#94A3B8]">Progres Hafalan</span>
                        <span className="text-[#38BDF8] font-bold">
                          {blindUnlockedSet.size}/{blindScopeElements.length}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#070910] border border-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#10B981] transition-all duration-300"
                          style={{
                            width: `${
                              blindScopeElements.length > 0
                                ? Math.round(
                                    (blindUnlockedSet.size / blindScopeElements.length) * 100
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Show unlocked element details safely once unlocked */}
                    {blindUnlockedSet.has(selectedElement.atomicNumber) && (
                      <div className="rounded-lg bg-[#090B12] border border-[#10B981]/30 p-3 space-y-1">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                          Unsur Terbuka Terakhir
                        </div>
                        <div className="font-display text-lg font-bold text-[#F4F1EA]">
                          {selectedElement.symbol} · {selectedElement.nameId}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {selectedElement.nameEn} · Z = {selectedElement.atomicNumber}
                        </div>
                        <div className="font-mono text-[11px] text-[#38BDF8] tabular-nums">
                          Ar {selectedElement.atomicMassDisplay} · {selectedElement.electronConfig}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-[#94A3B8] pt-3 border-t border-white/10 space-y-1">
                    <div>
                      <strong className="text-[#FBBF24]">Kotak Emas:</strong> Target aktif
                    </div>
                    <div>
                      <strong className="text-[#34D399]">Kotak Hijau:</strong> Baru berhasil dibuka
                    </div>
                  </div>
                </div>
              ) : (
                <ElementInspectorPanel
                  element={displayEl}
                  temperatureC={temperatureC}
                  tempUnit={tempUnit}
                  onFocusOnBoard={onFocusOnBoard}
                />
              )}
            </div>

          {/* Right Periodic Grid + Legends */}
          <div className="flex-1 bg-[#10121B]/80 border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-2.5 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10 text-[11px]">
              <div className="flex items-center gap-3">
                {(['Solid', 'Liquid', 'Gas', 'Unknown'] as const).map((st) => {
                  const m = MATTER_STATE_META[st];
                  return (
                    <span key={st} className="flex items-center gap-1.5 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: m.hex }} />
                      <span style={{ color: m.textHex }}>{m.label}</span>
                    </span>
                  );
                })}
              </div>
              <span className="font-mono text-[11px] text-[#A6A9B7] tabular-nums">
                Active Temp: <strong className="text-[#FF8733]">{temperatureC}°C</strong> ({(temperatureC + 273.15).toFixed(2)} K)
              </span>
            </div>

            {/* 19-Track Grid: Narrow Interactive Period Column (1-7) + 18 Interactive Group Columns (1 IA - 18 VIIIA) */}
            <div className="min-w-[848px] flex flex-col gap-1">
              <div className="grid grid-cols-[28px_repeat(18,minmax(0,1fr))] gap-1 text-center pb-1 items-stretch">
                <div
                  className="flex items-center justify-center font-mono text-[8px] font-semibold text-[#A6A9B7]/70 select-none tabular-nums"
                  title="Period (rows 1–7) / Group (columns 1–18)"
                >
                  P/G
                </div>
                {Array.from({ length: 18 }).map((_, idx) => {
                  const g = idx + 1;
                  const isGroupLocked = selectedGroupFilter === g;
                  const isGroupHovered = hoveredGroup === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-label={`Group ${g} (${GROUP_TRADITIONAL_LABELS[g]})`}
                      aria-pressed={isGroupLocked}
                      title={`Group ${g} (${GROUP_TRADITIONAL_LABELS[g]}) — Hover to preview, click to lock`}
                      onMouseEnter={() => setHoveredGroup(g)}
                      onMouseLeave={() => setHoveredGroup(null)}
                      onClick={() => setSelectedGroupFilter(isGroupLocked ? null : g)}
                      className={`leading-tight py-1 px-0.5 rounded-md border cursor-pointer transition-all duration-150 flex flex-col items-center justify-center select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#286BFF] ${
                        isGroupLocked
                          ? 'bg-[#286BFF]/25 border-[#286BFF] text-white shadow-[0_0_0_1px_rgba(40,107,255,0.35)]'
                          : isGroupHovered
                          ? 'bg-[#20222D] border-white/25 text-white'
                          : 'bg-transparent border-transparent hover:bg-[#20222D] hover:border-white/20 text-[#F4F1EA]'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums ${
                          isGroupLocked ? 'text-[#93C5FD]' : 'text-[#F4F1EA]'
                        }`}
                      >
                        {g}
                      </span>
                      <span
                        className={`font-mono text-[8px] tabular-nums ${
                          isGroupLocked ? 'text-white' : 'text-[#A6A9B7]'
                        }`}
                      >
                        {GROUP_TRADITIONAL_LABELS[g]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-[28px_repeat(18,minmax(0,1fr))] gap-1">
                {Array.from({ length: 7 }).map((_, pIdx) => {
                  const period = pIdx + 1;
                  const isPeriodLocked = periodFilter === String(period);
                  const isPeriodHovered = hoveredPeriod === period;
                  const isLaLocked = selectedCategoryFilter === 'Lantanida';
                  const isLaHovered = hoveredSeries === 'Lantanida';
                  const isAcLocked = selectedCategoryFilter === 'Aktinida';
                  const isAcHovered = hoveredSeries === 'Aktinida';

                  return (
                    <React.Fragment key={`period-row-${period}`}>
                      <button
                        type="button"
                        aria-label={`Period ${period}`}
                        aria-pressed={isPeriodLocked}
                        title={
                          period === 6
                            ? 'Period 6 (includes Lanthanides 57–71) — Hover to preview, click to lock'
                            : period === 7
                            ? 'Period 7 (includes Actinides 89–103) — Hover to preview, click to lock'
                            : `Period ${period} — Hover to preview, click to lock`
                        }
                        onMouseEnter={() => setHoveredPeriod(period)}
                        onMouseLeave={() => setHoveredPeriod(null)}
                        onClick={() => setPeriodFilter(isPeriodLocked ? 'all' : String(period))}
                        className={`w-full h-full min-h-[42px] rounded-md border font-mono text-[11px] font-bold tabular-nums flex items-center justify-center cursor-pointer transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#286BFF] ${
                          isPeriodLocked
                            ? 'bg-[#286BFF]/25 border-[#286BFF] text-[#93C5FD] shadow-[0_0_0_1px_rgba(40,107,255,0.35)]'
                            : isPeriodHovered
                            ? 'bg-[#20222D] border-white/25 text-white'
                            : 'bg-[#12131A]/70 border-white/5 text-[#A6A9B7] hover:bg-[#20222D] hover:border-white/20 hover:text-white'
                        }`}
                      >
                        {period}
                      </button>

                      {Array.from({ length: 18 }).map((__, gIdx) => {
                        const group = gIdx + 1;
                        if (period === 6 && group === 3) {
                          const isDimmed = highlightState.isLanthanidePlaceholderDimmed;
                          return (
                            <button
                              key="la-slot"
                              type="button"
                              aria-label="Lanthanides 57 to 71"
                              aria-pressed={isLaLocked}
                              title="Lanthanides (57–71) — Hover to preview, click to toggle"
                              onMouseEnter={() => setHoveredSeries('Lantanida')}
                              onMouseLeave={() => setHoveredSeries(null)}
                              onClick={() => setSelectedCategoryFilter(isLaLocked ? null : 'Lantanida')}
                              className={`flex flex-col items-center justify-center rounded-md border p-1 text-center cursor-pointer select-none transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] ${
                                isDimmed
                                  ? 'opacity-30 bg-[#121218] border-white/5'
                                  : isLaLocked
                                  ? 'bg-[#163845] border-[#67E8F9] ring-1 ring-[#67E8F9] scale-[1.04] z-10'
                                  : isLaHovered
                                  ? 'bg-[#17333D] border-[#67E8F9]/80 scale-[1.04] z-10'
                                  : 'bg-[#12262E] border-[#1E6178] hover:border-[#67E8F9]/70 hover:scale-[1.04] hover:z-10'
                              }`}
                            >
                              <span
                                className={`font-mono text-[8px] font-bold tabular-nums ${
                                  isDimmed ? 'text-[#4B5563]' : 'text-[#67E8F9]'
                                }`}
                              >
                                57–71
                              </span>
                              <span
                                className={`text-[7px] font-semibold ${
                                  isDimmed ? 'text-[#4B5563]' : 'text-[#A6A9B7]'
                                }`}
                              >
                                La–Lu
                              </span>
                            </button>
                          );
                        }
                        if (period === 7 && group === 3) {
                          const isDimmed = highlightState.isActinidePlaceholderDimmed;
                          return (
                            <button
                              key="ac-slot"
                              type="button"
                              aria-label="Actinides 89 to 103"
                              aria-pressed={isAcLocked}
                              title="Actinides (89–103) — Hover to preview, click to toggle"
                              onMouseEnter={() => setHoveredSeries('Aktinida')}
                              onMouseLeave={() => setHoveredSeries(null)}
                              onClick={() => setSelectedCategoryFilter(isAcLocked ? null : 'Aktinida')}
                              className={`flex flex-col items-center justify-center rounded-md border p-1 text-center cursor-pointer select-none transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDA4AF] ${
                                isDimmed
                                  ? 'opacity-30 bg-[#121218] border-white/5'
                                  : isAcLocked
                                  ? 'bg-[#421B28] border-[#FDA4AF] ring-1 ring-[#FDA4AF] scale-[1.04] z-10'
                                  : isAcHovered
                                  ? 'bg-[#3A1924] border-[#FDA4AF]/80 scale-[1.04] z-10'
                                  : 'bg-[#2E161E] border-[#822744] hover:border-[#FDA4AF]/70 hover:scale-[1.04] hover:z-10'
                              }`}
                            >
                              <span
                                className={`font-mono text-[8px] font-bold tabular-nums ${
                                  isDimmed ? 'text-[#4B5563]' : 'text-[#FDA4AF]'
                                }`}
                              >
                                89–103
                              </span>
                              <span
                                className={`text-[7px] font-semibold ${
                                  isDimmed ? 'text-[#4B5563]' : 'text-[#A6A9B7]'
                                }`}
                              >
                                Ac–Lr
                              </span>
                            </button>
                          );
                        }
                        const el = gridMap[`${period}-${group}`];
                        if (!el) return <div key={`empty-${period}-${group}`} />;
                        return renderElementCell(el);
                      })}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Lanthanides & Actinides positioned tightly beneath main grid */}
              <div className="grid grid-cols-[28px_repeat(18,minmax(0,1fr))] gap-1 mt-1.5">
                {(() => {
                  const isLaLocked = selectedCategoryFilter === 'Lantanida';
                  const isLaHovered = hoveredSeries === 'Lantanida';
                  const isLaDimmed = highlightState.isLanthanidePlaceholderDimmed;
                  return (
                    <button
                      type="button"
                      aria-label="Highlight Lanthanides (Period 6)"
                      aria-pressed={isLaLocked}
                      title="Lanthanides (57–71) — Hover to preview, click to toggle"
                      onMouseEnter={() => setHoveredSeries('Lantanida')}
                      onMouseLeave={() => setHoveredSeries(null)}
                      onClick={() => setSelectedCategoryFilter(isLaLocked ? null : 'Lantanida')}
                      className={`col-span-3 flex items-center justify-end px-2 py-1 rounded-md border text-[9px] font-bold uppercase tracking-wider cursor-pointer select-none transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] ${
                        isLaLocked
                          ? 'bg-[#163845] border-[#67E8F9] text-[#67E8F9]'
                          : isLaHovered
                          ? 'bg-[#12262E] border-[#67E8F9]/60 text-[#67E8F9]'
                          : isLaDimmed
                          ? 'border-transparent text-[#67E8F9]/35 hover:text-[#67E8F9] hover:bg-[#12262E]/70'
                          : 'border-transparent text-[#67E8F9] hover:bg-[#12262E]/80 hover:border-[#1E6178]'
                      }`}
                    >
                      <span className="font-mono tabular-nums whitespace-nowrap">6 · Lanthanides</span>
                    </button>
                  );
                })()}
                {lanthanides.map((el) => renderElementCell(el))}
                <div />

                {(() => {
                  const isAcLocked = selectedCategoryFilter === 'Aktinida';
                  const isAcHovered = hoveredSeries === 'Aktinida';
                  const isAcDimmed = highlightState.isActinidePlaceholderDimmed;
                  return (
                    <button
                      type="button"
                      aria-label="Highlight Actinides (Period 7)"
                      aria-pressed={isAcLocked}
                      title="Actinides (89–103) — Hover to preview, click to toggle"
                      onMouseEnter={() => setHoveredSeries('Aktinida')}
                      onMouseLeave={() => setHoveredSeries(null)}
                      onClick={() => setSelectedCategoryFilter(isAcLocked ? null : 'Aktinida')}
                      className={`col-span-3 flex items-center justify-end px-2 py-1 rounded-md border text-[9px] font-bold uppercase tracking-wider cursor-pointer select-none transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDA4AF] ${
                        isAcLocked
                          ? 'bg-[#421B28] border-[#FDA4AF] text-[#FDA4AF]'
                          : isAcHovered
                          ? 'bg-[#2E161E] border-[#FDA4AF]/60 text-[#FDA4AF]'
                          : isAcDimmed
                          ? 'border-transparent text-[#FDA4AF]/35 hover:text-[#FDA4AF] hover:bg-[#2E161E]/70'
                          : 'border-transparent text-[#FDA4AF] hover:bg-[#2E161E]/80 hover:border-[#822744]'
                      }`}
                    >
                      <span className="font-mono tabular-nums whitespace-nowrap">7 · Actinides</span>
                    </button>
                  );
                })()}
                {actinides.map((el) => renderElementCell(el))}
                <div />
              </div>
            </div>

            {/* Interactive 10-Category Filter Legend + Unified Clear Filter */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 border-t border-white/10">
              {CHEMICAL_CATEGORIES.map((cat) => {
                const isSelected = selectedCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCategoryFilter(isSelected ? null : cat.id)}
                    style={{
                      backgroundColor: isSelected ? cat.accentHex : cat.surfaceHex,
                      borderColor: cat.borderHex,
                      color: isSelected ? '#09090D' : cat.textHex,
                    }}
                    className="px-2 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1.5 cursor-pointer transition-all duration-150"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: isSelected ? '#09090D' : cat.accentHex }}
                    />
                    <span>{cat.nameEn} ({cat.nameId})</span>
                  </button>
                );
              })}
              {highlightState.hasLockedFilter && (
                <div className="flex items-center gap-2 pl-2 ml-1 border-l border-white/15">
                  {activeFilterSummary && (
                    <span className="font-mono text-[10px] text-[#A6A9B7] tabular-nums">
                      {activeFilterSummary}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="px-2 py-1 text-[10px] font-semibold text-[#F4F1EA] hover:text-[#FF8733] underline cursor-pointer transition-colors duration-150 whitespace-nowrap"
                  >
                    Clear Filter
                  </button>
                </div>
              )}
            </div>
          </div>
          </div>

          {!isBlindChallengeActive && (
            <ElementDossierSection
              element={displayEl}
              language={dossierLang}
              onLanguageChange={setDossierLang}
            />
          )}
        </div>
      )}

      {activeTab === 'electrons' && (
        <div className="flex-1 flex flex-col gap-3 min-h-[420px]">
          <OrbitalVisualizer3D element={selectedElement} />
          <ElementDossierSection
            element={selectedElement}
            language={dossierLang}
            onLanguageChange={setDossierLang}
          />
        </div>
      )}

      {activeTab === 'isotopes' && (
        <div className="flex-1 min-h-[380px]">
          <IsotopeViewer element={selectedElement} onSelectElement={onSelectElement} />
        </div>
      )}

      {activeTab === 'compounds' && (
        <div className="flex-1 min-h-[380px]">
          <CompoundExplorer
            selectedElement={selectedElement}
            initialCompoundId={focusedCompoundId}
            onCalculateMolarMass={(formula) => openMolarMassCalculator(formula)}
            onSelectElement={(el) => {
              onSelectElement(el);
              setActiveTab('properties');
            }}
          />
        </div>
      )}

      {activeTab === 'materi' && (
        <div className="flex-1 min-h-[420px] flex flex-col">
          <ChemistryMaterialModule selectedElement={selectedElement} />
        </div>
      )}
      </div>

      {/* Interactive Chemistry Tool Modals */}
      <FlameTestModal
        isOpen={activeToolModal === 'flame'}
        initialElement={selectedElement}
        onClose={() => setActiveToolModal('none')}
        onSelectElement={onSelectElement}
      />

      <BondBuilderModal
        isOpen={activeToolModal === 'bond'}
        initialElement={selectedElement}
        onClose={() => setActiveToolModal('none')}
        onOpenCompound3D={(compoundId) => {
          setFocusedCompoundId(compoundId);
          setActiveTab('compounds');
        }}
      />

      <ElementComparatorModal
        isOpen={activeToolModal === 'compare'}
        initialElement={selectedElement}
        onClose={() => setActiveToolModal('none')}
      />

      <AtomicSpectrumModal
        isOpen={activeToolModal === 'spectrum'}
        initialElement={selectedElement}
        onClose={() => setActiveToolModal('none')}
        onSelectElement={onSelectElement}
      />

      <MolarMassCalculatorModal
        isOpen={activeToolModal === 'molar_mass'}
        initialFormula={molarMassInitialFormula}
        onClose={() => setActiveToolModal('none')}
      />

      <EverydayReactionsLab
        isOpen={activeToolModal === 'everyday_reactions'}
        onClose={() => setActiveToolModal('none')}
      />

      <NuclearLabModal
        isOpen={activeToolModal === 'nuclear_lab'}
        initialSubTab={nuclearInitialSubTab}
        onClose={() => {
          setActiveToolModal('none');
          setNuclearInitialSubTab('fusion');
        }}
      />

      <MysterySubstanceLab
        isOpen={activeToolModal === 'mystery_lab'}
        onClose={() => setActiveToolModal('none')}
      />

      <TitrationLab3D
        isOpen={activeToolModal === 'titration_3d'}
        onClose={() => setActiveToolModal('none')}
      />

      <PhaseChamberLab
        isOpen={activeToolModal === 'phase_chamber'}
        onClose={() => setActiveToolModal('none')}
      />

      <RadiometricDatingLab
        isOpen={activeToolModal === 'radiometric_lab'}
        onClose={() => setActiveToolModal('none')}
      />
    </div>
  );
};

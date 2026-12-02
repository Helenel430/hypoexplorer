import { useMemo, useState } from 'react';
import type { AppView, LibraryEntry } from '../appRouter';
import { SelectionSearchBox } from '../common/GenePicker';
import { Modal } from '../common/Modal';
import { DATASET_CATEGORIES, type DatasetCategory } from '../data/datasetCategories';
import { listDatasets } from '../data/datasets';
import { useGeneSelection } from '../explorer/explorerSession';
import { geneVocabulary, useBoundGeneSelection } from '../explorer/geneVocabulary';
import { useSearchVocabulary } from '../search/useSearchVocabulary';
import HubGuideCard from './HubGuideCard';

const PAUSED_KEY = 'hypoexplorer:tutorial-paused-v1';
const EXAMPLE_GENES = ['POMC', 'AGRP', 'OXT'] as const;
const GUIDE_IDS = ['basic', 'expression', 'state', 'cross-study'] as const;
const BASIC_STEP_COUNT = 5;
const CHANGE_TARGET = '.report-de-table tbody:not([hidden]) .report-effect-trigger';
type GuideId = (typeof GUIDE_IDS)[number];
type BasicComparisonStep = 2 | 3 | 4;

interface PausedGuide {
  guide: GuideId;
  comparison: boolean;
  basicStep?: BasicComparisonStep;
  hash: string;
}

function readPausedGuide(): PausedGuide | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(PAUSED_KEY) ?? 'null');
    return stored && GUIDE_IDS.includes(stored.guide) && typeof stored.comparison === 'boolean'
      && typeof stored.hash === 'string' && stored.hash.startsWith('#/') ? stored : null;
  } catch {
    return null;
  }
}

interface TutorialMenuProps {
  paused: PausedGuide | null;
  onResume: () => void;
  onBasic: () => void;
  onExpression: (gene: string) => void;
  onState: (category: DatasetCategory) => void;
  onComparison: () => void;
}

function TutorialMenu({ paused, onResume, onBasic, onExpression, onState, onComparison }: TutorialMenuProps) {
  const [state, setState] = useState('');
  const availableStates = useMemo(() => {
    const categories = new Set(listDatasets().map((dataset) => dataset.category));
    return DATASET_CATEGORIES.filter((category) => category !== 'Primate atlas' && categories.has(category));
  }, []);
  const selectedState = availableStates.find((category) => category === state);
  const search = useSearchVocabulary(true, { partial: true });
  const vocabulary = useMemo(() => {
    const names = new Set<string>(EXAMPLE_GENES);
    for (const gene of search?.genes ?? []) names.add(gene.symbol);
    return geneVocabulary([{ geneNames: [...names], authority: null }], { caseFolded: true });
  }, [search]);
  const selection = useBoundGeneSelection(useGeneSelection(), vocabulary);
  const gene = selection.genes[0];

  return (
    <div className="tutorial-menu">
      <section className="tutorial-theme">
        <h3>Basic</h3>
        <p>Find a gene and read a study comparison.</p>
        {paused && <button type="button" className="btn" onClick={onResume}>Resume guide</button>}
        <button type="button" className="btn hub-guide-next" onClick={onBasic}>Begin tutorial</button>
      </section>
      <section className="tutorial-theme">
        <h3>Where is a gene expressed?</h3>
        <SelectionSearchBox selection={{ ...selection, add: (symbol) => selection.replace([symbol]) }}
          scopeLabel="the HypoExplorer gene catalog" />
        <label>
          Or choose an example gene
          <select className="input" value={EXAMPLE_GENES.find((symbol) => symbol === gene) ?? ''}
            onChange={(event) => selection.replace(event.target.value ? [event.target.value] : [])}>
            <option value="">Choose a gene</option>
            {EXAMPLE_GENES.map((symbol) => <option key={symbol}>{symbol}</option>)}
          </select>
        </label>
        <button type="button" className="btn" disabled={!gene} onClick={() => onExpression(gene)}>
          {gene ? `Show ${gene} expression` : 'Show expression'}
        </button>
      </section>
      <section className="tutorial-theme">
        <h3>How does a state affect gene expression?</h3>
        <label>
          State or study theme
          <select className="input" value={state} onChange={(event) => setState(event.target.value)}>
            <option value="">Choose a state</option>
            {availableStates.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <button type="button" className="btn" disabled={!selectedState}
          onClick={() => { if (selectedState) onState(selectedState); }}>Find studies</button>
      </section>
      <section className="tutorial-theme">
        <h3>Does a result hold across studies?</h3>
        <p>Follow POMC across comparable study rows and examine the direction of change.</p>
        <button type="button" className="btn" onClick={onComparison}>Compare study results</button>
      </section>
    </div>
  );
}

interface TutorialPreviewProps {
  view: AppView;
  reportGene: string | null;
  libraryDatasetId: string | null;
  welcomeOpen: boolean;
  onDismissWelcome: () => void;
  menuOpen: boolean;
  onMenuChange: (open: boolean) => void;
  onHome: () => void;
  onGene: (gene: string) => void;
  onLibrary: (options: LibraryEntry) => void;
}

export default function TutorialPreview({
  view, reportGene, libraryDatasetId, welcomeOpen, onDismissWelcome, menuOpen, onMenuChange, onHome, onGene, onLibrary,
}: TutorialPreviewProps) {
  const [guide, setGuide] = useState<GuideId | null>(null);
  const [paused, setPaused] = useState(readPausedGuide);
  const [comparison, setComparison] = useState(false);
  const [basicStep, setBasicStep] = useState<BasicComparisonStep>(2);

  function savePaused(value: PausedGuide | null) {
    setPaused(value);
    try {
      if (value) sessionStorage.setItem(PAUSED_KEY, JSON.stringify(value));
      else sessionStorage.removeItem(PAUSED_KEY);
    } catch {
      // Resume remains available while this preview is mounted.
    }
  }

  function start(next: GuideId) {
    onDismissWelcome();
    savePaused(null);
    setComparison(false);
    setBasicStep(2);
    setGuide(next);
    onMenuChange(false);
  }

  function beginBasic() {
    start('basic');
    if (view !== 'hub') onHome();
  }

  function pause() {
    if (!guide) return;
    savePaused({ guide, comparison, basicStep, hash: window.location.hash || '#/' });
    setGuide(null);
  }

  function resume() {
    if (!paused) return;
    setGuide(paused.guide);
    setComparison(paused.comparison);
    setBasicStep(paused.basicStep === 3 || paused.basicStep === 4 ? paused.basicStep : 2);
    if (window.location.hash !== paused.hash) window.location.hash = paused.hash;
    savePaused(null);
    onMenuChange(false);
  }

  function finish() {
    savePaused(null);
    setGuide(null);
  }

  function chooseTheme() {
    finish();
    onMenuChange(true);
  }

  const finishAction = <button type="button" className="btn hub-guide-next" onClick={finish}>Finish</button>;
  let card = null;

  if (guide === 'basic' && view === 'hub') {
    card = <HubGuideCard key="basic-search" target=".hub-search" title="Search for a gene" step={0} count={BASIC_STEP_COUNT} onClose={pause}
      description="Type POMC into the homepage search. Pick the gene from the suggestions or press Enter to see results." />;
  } else if (guide === 'basic' && view === 'search') {
    card = <HubGuideCard key="basic-results" target=".search-list--match, .search-none" title="Open a gene page" step={1} count={BASIC_STEP_COUNT} onClose={pause}
      description="Select the POMC result to open its gene page. You can also explore another gene from your results." />;
  } else if (guide === 'basic' && view === 'report' && reportGene && basicStep === 2) {
    card = (
      <HubGuideCard key="basic-report" target="#report-de-title" title="Find a study comparison"
        step={2} count={BASIC_STEP_COUNT} onClose={pause}
        description="Each row describes one comparison for a study and population. Read the two groups in the Comparison column. The reported change is for the first group relative to the second. Check Population and source to see which samples the study measured.">
        <button type="button" className="btn hub-guide-next" onClick={() => setBasicStep(3)}>Next</button>
      </HubGuideCard>
    );
  } else if (guide === 'basic' && view === 'report' && reportGene && basicStep === 3) {
    card = (
      <HubGuideCard key="basic-fold-change" target={CHANGE_TARGET} fallbackTarget="#report-de-title"
        title="Read log₂ fold change" step={3} count={BASIC_STEP_COUNT} onClose={pause}
        description="Log₂ fold change measures the estimated expression difference between the two groups. +1 means twice as high in the first group, −1 means half as high, and 0 means no estimated change. Look at FDR separately for statistical support.">
        <button type="button" className="btn" onClick={() => setBasicStep(2)}>Back</button>
        <button type="button" className="btn hub-guide-next" onClick={() => setBasicStep(4)}>Next</button>
      </HubGuideCard>
    );
  } else if (guide === 'basic' && view === 'report' && reportGene) {
    card = (
      <HubGuideCard key="basic-graph" target={CHANGE_TARGET} fallbackTarget="#report-de-title"
        title="Open a sample graph" step={4} count={BASIC_STEP_COUNT} onClose={pause}
        description="Click the highlighted change value to open its sample graph. Dots are individual samples, bars show group means, and whiskers show the standard error of the mean (SEM). Close the graph to try another row or finish."
        fallbackDescription="Open a study category with measured results, then select a change value to see its sample graph. If the table is empty, broaden the study filters.">
        <button type="button" className="btn" onClick={() => setBasicStep(3)}>Back</button>
        <button type="button" className="btn" onClick={chooseTheme}>Choose a theme</button>
        {finishAction}
      </HubGuideCard>
    );
  } else if (guide === 'expression' && view === 'report' && reportGene) {
    card = (
      <HubGuideCard key={reportGene} target="#gene-expr-title" title="Explore baseline expression" step={0} count={1} onClose={pause}
        description="Open a source tile to see where this gene is expressed by population or tissue. Check the source and expression unit before comparing values.">
        <button type="button" className="btn" onClick={() => onMenuChange(true)}>Change gene</button>
        {finishAction}
      </HubGuideCard>
    );
  } else if (guide === 'state' && view === 'library') {
    card = libraryDatasetId ? (
      <HubGuideCard key={libraryDatasetId} target=".study-record-title" title="Read the study comparison" step={1} count={2} onClose={pause}
        description="Look under Study details for the baseline and comparison groups. Use the Result section to see which genes changed.">
        {finishAction}
      </HubGuideCard>
    ) : (
      <HubGuideCard key="state-library" target=".library-filterbar" title="Find studies for this state" step={0} count={2} onClose={pause}
        description="The Dataset Library opens with the selected category. Choose a study to inspect its comparison.">
        <button type="button" className="btn" onClick={() => onMenuChange(true)}>Change state</button>
      </HubGuideCard>
    );
  } else if (guide === 'cross-study' && view === 'report' && reportGene?.toUpperCase() === 'POMC') {
    card = comparison ? (
      <HubGuideCard key="compare-rows" target="#report-de-title" title="Compare study results" step={1} count={2} onClose={pause}
        description="Follow POMC across rows with comparable conditions. Check the effect direction, study design, and uncertainty before deciding whether the result holds.">
        {finishAction}
      </HubGuideCard>
    ) : (
      <HubGuideCard key="compare-intro" target=".report-jump" title="Does a result hold across studies?" step={0} count={2} onClose={pause}
        description="Start on the POMC gene page and use its differential-expression table to compare results study by study.">
        <button type="button" className="btn hub-guide-next" onClick={() => setComparison(true)}>Next</button>
      </HubGuideCard>
    );
  }

  return (
    <>
      {welcomeOpen && !menuOpen && (
        <Modal ariaLabel="New to HypoExplorer?" height="fit-content"
          panelClassName="tutorial-welcome" onClose={onDismissWelcome}>
          <div className="tutorial-invitation">
            <h2>New to HypoExplorer?</h2>
            <p>Follow a short guide to search for a gene and read its results.</p>
            <div className="tutorial-actions">
              <button type="button" className="btn" onClick={onDismissWelcome}>Skip</button>
              <button type="button" className="btn hub-guide-next" onClick={beginBasic}>Begin tutorial</button>
            </div>
          </div>
        </Modal>
      )}
      {card}
      {menuOpen && (
        <Modal title="Tutorials" width="min(520px, 94vw)" height="auto" onClose={() => onMenuChange(false)}>
          <TutorialMenu paused={paused} onResume={resume} onBasic={beginBasic}
            onExpression={(gene) => { start('expression'); onGene(gene); }}
            onState={(category) => { start('state'); onLibrary({ categories: [category] }); }}
            onComparison={() => { start('cross-study'); onGene('POMC'); }} />
        </Modal>
      )}
    </>
  );
}

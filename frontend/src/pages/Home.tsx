import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <section className="hero-gradient rounded-card text-center max-w-2xl mx-auto pt-8 pb-14 px-6 sm:px-8 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-30">
          <div className="absolute top-10 left-10 w-24 h-24 rounded-full bg-primary-200/50 animate-float" />
          <div className="absolute bottom-16 right-12 w-16 h-16 rounded-full bg-primary-100/60 animate-float" style={{ animationDelay: '1s' }} />
        </div>
        <p className="text-sm font-semibold text-primary-600 uppercase tracking-widest mb-4 relative">
          Quality &amp; safety at a glance
        </p>
        <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-stone-900 mb-4 relative leading-tight tracking-tight">
          Smart Fruit Quality &amp; Safety Detection
        </h1>
        <p className="page-subheading text-stone-600 max-w-lg mx-auto relative mb-2">
          Upload an image or use your camera to scan fruit. Get instant quality, ripeness, and safety grades with clear explanations and a visual heatmap of what the AI looked at.
        </p>
        <p className="text-xs text-stone-500 max-w-md mx-auto relative">
          All processing runs on your device; no images are sent to external servers.
        </p>
        <Link
          to="/scan"
          className="btn-primary mt-8 text-base px-8 py-3.5 shadow-glow hover:shadow-glowLive animate-pulse-soft hover:animate-none hover:scale-105 active:scale-[0.98] transition-all duration-300 relative"
        >
          Start scan
        </Link>
      </section>

      {/* How it works - 3 steps */}
      <section className="mt-12">
        <h2 className="section-title text-xl mb-6">How it works</h2>
        <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
          {[
            { title: 'Upload or capture', desc: 'Use a photo from your device or take one with the camera. You can also try demo images to see the app in action.', anim: 'animate-slide-up-delay-1' },
            { title: 'Instant analysis', desc: 'Our AI classifies quality (fresh / damaged / rotten), ripeness (unripe / ripe / overripe), and fruit type (apple, banana, strawberry) with confidence scores.', anim: 'animate-slide-up-delay-2' },
            { title: 'Clear guidance', desc: 'You get a safety grade (safe / moderate risk / unsafe), a recommendation (eat now, process soon, or discard), and reasons in plain language.', anim: 'animate-slide-up-delay-3' },
          ].map((item) => (
            <div key={item.title} className={`card card-hover p-6 opacity-0 ${item.anim}`}>
              <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-lg mb-3">
                {item.title === 'Upload or capture' ? 1 : item.title === 'Instant analysis' ? 2 : 3}
              </div>
              <h3 className="font-semibold text-stone-800 mb-1.5 tracking-tight">{item.title}</h3>
              <p className="text-sm text-stone-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* What we detect */}
      <section className="mt-12 card p-6 sm:p-8">
        <h2 className="section-title text-xl mb-4">What we detect</h2>
        <p className="text-stone-600 text-sm leading-relaxed mb-6">
          The app analyzes fruit images and returns three kinds of information, plus an overall safety grade and recommendation.
        </p>
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <h3 className="font-semibold text-stone-800 mb-2 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">Q</span>
              Quality (freshness)
            </h3>
            <p className="text-sm text-stone-600 mb-2">Surface condition and signs of spoilage:</p>
            <ul className="text-sm text-stone-600 space-y-1 list-disc pl-5">
              <li><strong>Fresh</strong> — Good condition, no significant damage or decay</li>
              <li><strong>Damaged</strong> — Bruising, spots, or surface defects</li>
              <li><strong>Rotten</strong> — Spoilage, mold, or decay; not safe to eat</li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-stone-800 mb-2 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">R</span>
              Ripeness
            </h3>
            <p className="text-sm text-stone-600 mb-2">Stage of ripeness:</p>
            <ul className="text-sm text-stone-600 space-y-1 list-disc pl-5">
              <li><strong>Unripe</strong> — Still firm; may need time to ripen</li>
              <li><strong>Ripe</strong> — Ideal for eating</li>
              <li><strong>Overripe</strong> — Past peak; use soon or discard</li>
            </ul>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-stone-100">
          <h3 className="font-semibold text-stone-800 mb-2 flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs font-bold">S</span>
            Safety &amp; recommendation
          </h3>
          <p className="text-sm text-stone-600">
            A rule-based <strong>safety grade</strong> (safe / moderate risk / unsafe) is derived from quality and ripeness. You then get a clear <strong>recommendation</strong>: eat now, process soon (e.g. cook or use in a day), or discard. The app also explains <em>why</em> in short bullet points.
          </p>
        </div>
      </section>

      {/* Supported fruits & tips */}
      <section className="mt-12 grid sm:grid-cols-2 gap-6">
        <div className="card p-6">
          <h2 className="section-title mb-3">Supported fruits</h2>
          <p className="text-sm text-stone-600 mb-3">
            The model is trained to recognize and classify:
          </p>
          <ul className="flex flex-wrap gap-2">
            {['Apple', 'Banana', 'Strawberry'].map((f) => (
              <li key={f} className="px-3 py-1.5 rounded-button bg-stone-100 text-stone-700 text-sm font-medium">
                {f}
              </li>
            ))}
          </ul>
          <p className="text-xs text-stone-500 mt-3">
            You can leave fruit type on <strong>Auto</strong> to let the app detect it, or choose a specific fruit.
          </p>
        </div>
        <div className="card p-6 bg-amber-50/50 border-amber-100">
          <h2 className="section-title mb-3">Tips for best results</h2>
          <ul className="text-sm text-stone-600 space-y-2">
            <li>• Use a <strong>single fruit</strong> per image for clearer results</li>
            <li>• Good <strong>lighting</strong> and <strong>in-focus</strong> photos work best</li>
            <li>• Avoid very blurry or very dark images — the app may show a warning</li>
            <li>• Check the <strong>Grad-CAM heatmap</strong> on the result page to see which areas influenced the prediction</li>
          </ul>
        </div>
      </section>

      {/* Where your data goes + CTA */}
      <section className="mt-12 card p-6 text-center">
        <h2 className="section-title mb-2">Privacy &amp; data</h2>
        <p className="text-sm text-stone-600 max-w-xl mx-auto mb-6">
          All analysis runs locally. Your images and results are not sent to any external service. Scan history is stored on your machine so you can review past results and see insights (e.g. how many scans were fresh vs damaged).
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link to="/scan" className="btn-primary">
            Start scan
          </Link>
          <Link to="/about" className="btn-secondary">
            How it works (detailed)
          </Link>
          <Link to="/insights" className="btn-ghost">
            View insights
          </Link>
        </div>
      </section>
    </div>
  )
}

import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";

// Types
interface Apostle {
  id: string;
  name: string;
  canton: string;
  voted: boolean;
  vote?: "Yes" | "No";
}

interface Topic {
  id: string;
  title: string;
  description: string;
}

interface VotingState {
  currentTopic: number;
  isVoting: boolean;
  isTallying: boolean;
  results: { yes: number; no: number } | null;
  apostles: Apostle[];
}

const APOSTLES_DATA = [
  { id: "peter", name: "Peter", canton: "ZH" },
  { id: "andrew", name: "Andrew", canton: "BE" },
  { id: "james", name: "James", canton: "GE" },
  { id: "john", name: "John", canton: "ZH" },
  { id: "philip", name: "Philip", canton: "BE" },
  { id: "bartholomew", name: "Bartholomew", canton: "GE" },
  { id: "matthew", name: "Matthew", canton: "ZH" },
];

const TOPICS: Topic[] = [
  {
    id: "topic-1-renewable-energy",
    title: "100% Renewable Energy by 2035",
    description: "Mandate transition to renewable energy sources",
  },
  {
    id: "topic-2-ubi-pilot",
    title: "Universal Basic Income Pilot Program",
    description: "Launch 5-year UBI pilot in 3 cantons",
  },
  {
    id: "topic-3-digital-voting",
    title: "Permanent Digital Voting Infrastructure",
    description: "Establish secure digital voting for all referenda",
  },
];

const CANTON_COLORS: Record<string, string> = {
  ZH: "bg-blue-500",
  BE: "bg-red-500",
  GE: "bg-yellow-500",
};

const CANTON_NAMES: Record<string, string> = {
  ZH: "Zürich",
  BE: "Bern",
  GE: "Genève",
};

function App() {
  const [state, setState] = useState<VotingState>({
    currentTopic: 0,
    isVoting: false,
    isTallying: false,
    results: null,
    apostles: APOSTLES_DATA.map((a) => ({ ...a, voted: false })),
  });

  const currentTopic = TOPICS[state.currentTopic];

  const startVoting = async () => {
    setState((s) => ({
      ...s,
      isVoting: true,
      results: null,
      apostles: APOSTLES_DATA.map((a) => ({ ...a, voted: false })),
    }));

    // Simulate voting process
    for (let i = 0; i < APOSTLES_DATA.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const vote = i % 2 === 0 ? "No" : "Yes";

      setState((s) => ({
        ...s,
        apostles: s.apostles.map((a, idx) =>
          idx === i ? { ...a, voted: true, vote } : a
        ),
      }));
    }

    // Tallying
    setState((s) => ({ ...s, isVoting: false, isTallying: true }));
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Results (3 Yes, 4 No based on index % 2)
    setState((s) => ({
      ...s,
      isTallying: false,
      results: { yes: 3, no: 4 },
    }));
  };

  const nextTopic = () => {
    if (state.currentTopic < TOPICS.length - 1) {
      setState((s) => ({
        ...s,
        currentTopic: s.currentTopic + 1,
        results: null,
        apostles: APOSTLES_DATA.map((a) => ({ ...a, voted: false })),
      }));
    }
  };

  const prevTopic = () => {
    if (state.currentTopic > 0) {
      setState((s) => ({
        ...s,
        currentTopic: s.currentTopic - 1,
        results: null,
        apostles: APOSTLES_DATA.map((a) => ({ ...a, voted: false })),
      }));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-red-50">
      {/* Swiss Flag Pattern */}
      <div className="fixed top-0 left-0 w-full h-2 bg-red-600"></div>

      {/* Header */}
      <header className="bg-white shadow-sm border-b-4 border-red-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-red-600 rounded-lg flex items-center justify-center">
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">SwissVote</h1>
                <p className="text-sm text-gray-600">Apostles Demo - Decentralized Voting</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <a
                href="index.html"
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-semibold mr-2"
              >
                ← Home
              </a>
              <a
                href="viz.html"
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all font-semibold flex items-center space-x-2"
              >
                <span>🎨</span>
                <span>3D Visualization</span>
              </a>
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-red-600"></div>
                <div className="w-6 h-6 bg-white border-2 border-red-600"></div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Topic Navigation */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={prevTopic}
              disabled={state.currentTopic === 0}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-300 transition"
            >
              ← Previous
            </button>
            <div className="text-center flex-1 mx-8">
              <div className="text-sm text-gray-500 mb-1">
                Topic {state.currentTopic + 1} of {TOPICS.length}
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {currentTopic.title}
              </h2>
              <p className="text-gray-600">{currentTopic.description}</p>
            </div>
            <button
              onClick={nextTopic}
              disabled={state.currentTopic === TOPICS.length - 1}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-300 transition"
            >
              Next →
            </button>
          </div>

          {/* Progress Dots */}
          <div className="flex justify-center space-x-2">
            {TOPICS.map((_, idx) => (
              <div
                key={idx}
                className={`w-3 h-3 rounded-full ${
                  idx === state.currentTopic
                    ? "bg-red-600"
                    : "bg-gray-300"
                }`}
              ></div>
            ))}
          </div>
        </div>

        {/* Voting Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Apostles Grid */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                <span className="w-2 h-2 rounded-full bg-green-500 mr-3 animate-pulse"></span>
                The Seven Apostles
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {state.apostles.map((apostle) => (
                  <div
                    key={apostle.id}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      apostle.voted
                        ? "border-green-500 bg-green-50"
                        : "border-gray-200 bg-gray-50"
                    }`}
                  >
                    <div className="text-center">
                      <div className="relative inline-block mb-3">
                        <div
                          className={`w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-bold ${
                            CANTON_COLORS[apostle.canton]
                          }`}
                        >
                          {apostle.name[0]}
                        </div>
                        {apostle.voted && (
                          <div className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                            <svg
                              className="w-4 h-4 text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="font-semibold text-gray-900">
                        {apostle.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {CANTON_NAMES[apostle.canton]}
                      </div>
                      {apostle.vote && (
                        <div
                          className={`mt-2 text-xs font-bold ${
                            apostle.vote === "Yes"
                              ? "text-green-600"
                              : "text-red-600"
                          }`}
                        >
                          Voted {apostle.vote}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Action Button */}
              <div className="mt-8 text-center">
                <button
                  onClick={startVoting}
                  disabled={state.isVoting || state.isTallying}
                  className="px-8 py-4 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1"
                >
                  {state.isVoting
                    ? "Voting in Progress..."
                    : state.isTallying
                    ? "Tallying Votes..."
                    : state.results
                    ? "Vote Again"
                    : "Start Voting"}
                </button>
              </div>
            </div>
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-lg p-6 sticky top-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">
                Results
              </h3>

              {!state.results && !state.isTallying && (
                <div className="text-center text-gray-500 py-12">
                  <svg
                    className="w-16 h-16 mx-auto mb-4 text-gray-300"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                    <path
                      fillRule="evenodd"
                      d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <p>Awaiting votes...</p>
                </div>
              )}

              {state.isTallying && (
                <div className="text-center py-12">
                  <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-gray-200 border-t-red-600 mb-4"></div>
                  <p className="text-gray-600 font-semibold">
                    Computing tally...
                  </p>
                </div>
              )}

              {state.results && (
                <div className="space-y-6">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-green-600">Yes</span>
                      <span className="text-2xl font-bold text-green-600">
                        {state.results.yes}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-8">
                      <div
                        className="bg-green-500 h-8 rounded-full transition-all duration-1000 flex items-center justify-end pr-3"
                        style={{
                          width: `${
                            (state.results.yes /
                              (state.results.yes + state.results.no)) *
                            100
                          }%`,
                        }}
                      >
                        <span className="text-white font-bold text-sm">
                          {Math.round(
                            (state.results.yes /
                              (state.results.yes + state.results.no)) *
                              100
                          )}
                          %
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-red-600">No</span>
                      <span className="text-2xl font-bold text-red-600">
                        {state.results.no}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-8">
                      <div
                        className="bg-red-500 h-8 rounded-full transition-all duration-1000 flex items-center justify-end pr-3"
                        style={{
                          width: `${
                            (state.results.no /
                              (state.results.yes + state.results.no)) *
                            100
                          }%`,
                        }}
                      >
                        <span className="text-white font-bold text-sm">
                          {Math.round(
                            (state.results.no /
                              (state.results.yes + state.results.no)) *
                              100
                          )}
                          %
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Total Votes</span>
                      <span className="font-bold">
                        {state.results.yes + state.results.no}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600 mt-2">
                      <span>Outcome</span>
                      <span
                        className={`font-bold ${
                          state.results.yes > state.results.no
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        {state.results.yes > state.results.no
                          ? "✓ Passed"
                          : "✗ Rejected"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Info Panel */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 mt-6">
              <div className="flex items-start">
                <svg
                  className="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
                <div className="text-sm text-blue-800">
                  <p className="font-semibold mb-1">About this demo</p>
                  <p className="text-xs leading-relaxed">
                    This demonstrates SwissVote's decentralized voting system
                    where each apostle votes independently using zero-knowledge
                    proofs to maintain privacy while ensuring verifiability.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl shadow-lg p-6 border-t-4 border-green-500">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <h4 className="font-bold text-gray-900 mb-2">Verifiable</h4>
            <p className="text-sm text-gray-600">
              Every vote is cryptographically verified and recorded on the
              bulletin board with Merkle proofs
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border-t-4 border-blue-500">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
              </svg>
            </div>
            <h4 className="font-bold text-gray-900 mb-2">Private</h4>
            <p className="text-sm text-gray-600">
              Zero-knowledge proofs ensure vote secrecy while allowing
              verification of eligibility
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 border-t-4 border-red-500">
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            </div>
            <h4 className="font-bold text-gray-900 mb-2">Decentralized</h4>
            <p className="text-sm text-gray-600">
              Multiple canton nodes ensure no single point of failure or trust
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-gray-600">
            <p>SwissVote POC - Decentralized Digital Voting for Switzerland</p>
            <p className="mt-1 text-xs">Built with Bun, React, and Tailwind CSS</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<App />);

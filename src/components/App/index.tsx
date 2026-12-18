import React, { useState, useCallback, useEffect, useRef } from "react";
import styles from "./App.module.css";
import GameMenu from "../GameMenu";
import Instructions from "../Instructions";
import GameContainer from "../GameContainer";
import PowerUpBar, { POWER_UP_ICONS } from "../PowerUpBar";
import Score from "../Score";
import NewGameModal from "../NewGameMenu";
import Modal from "../Modal";
import Leaderboard from "../Leaderboard";
import {
  sortTileSet,
  findNextBlock,
  validMovementsAvailable,
  sortTileSetById,
  createHexGrid,
  isBlocked,
} from "../../utils/gameLogic";
import {
  HighScoreEntry,
  qualifiesForHighScore,
} from "../../utils/highScores";
import useLocalStorage from "../../hooks/useLocalStorage";
import useGameTiles from "../../hooks/useGameTiles";
import useViewport from "../../hooks/useWindowScale";
import useSwipe from "../../hooks/useSwipe";
import useTheme from "../../hooks/useTheme";
import useSound from "../../hooks/useSound";
import { initAudioUnlock } from "../../utils/soundManager";
import useRemoteHighScores from "../../hooks/useRemoteHighScores";
import useAchievements from "../../hooks/useAchievements";
import AchievementToasts, { ToastItem } from "../AchievementToast";
import AchievementsPanel from "../AchievementsPanel";
import AdSlot from "../AdSlot";
import {
  loadSavedGame,
  saveGame,
  clearSavedGame,
  loadLastRadius,
  saveLastRadius,
} from "../../utils/savedGameStorage";
import { BOOST_TILE_VALUE, DEFAULT_RADIUS, DOUBLE_MAX_VALUE, LEADERBOARD_SIZE, POWER_UPS, UNUSED_POWER_UP_BONUS_RATE, WIN_TILE_BY_RADIUS } from "../../config/gameConfig";
import {
  getGrantedCharges,
  getNextMilestoneTile,
  getReachedMilestones,
  getTotalCharges,
} from "../../utils/powerUpCharges";

const initialSavedGame = loadSavedGame();
const initialBestTile = Math.max(
  initialSavedGame?.bestTile ?? 0,
  ...(initialSavedGame?.tileSet ?? []).map((tile) => tile.value)
);
const initialRadius = initialSavedGame?.radius ?? loadLastRadius() ?? DEFAULT_RADIUS;

export const App: React.FC = () => {
  const [isModalShown, setIsModalShown] = useState(false);
  const [radius, setRadius] = useState(initialRadius);
  const [grid, setGrid] = useState<gridElement[]>(initialSavedGame?.grid ?? []);
  const [tileSet, setTileSet] = useState<gridElement[]>(initialSavedGame?.tileSet ?? []);
  const [historyTileSet, setHistoryTileSet] = useState<gridElement[]>(initialSavedGame?.historyTileSet ?? []);
  const [isMovementBlocked, setIsMovementBlocked] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isWin, setIsWin] = useState(initialSavedGame?.isWin ?? false);
  const [hasKeptPlaying, setHasKeptPlaying] = useState(initialSavedGame?.hasKeptPlaying ?? false);

  const [bankedBonus, setBankedBonus] = useState<number | null>(initialSavedGame?.bankedBonus ?? null);
  const [score, setScore] = useState(initialSavedGame?.score ?? 0);

  // Highest tile value ever produced this run; only grows, so removing the
  // biggest tile (Remove power-up) can't shrink it.
  const [bestTile, setBestTile] = useState(initialBestTile);
  const [rewardQueue, setRewardQueue] = useState<ToastItem[]>([]);
  const rewardedTileRef = useRef<number>(initialBestTile);

  const [isUndoAvailable, setIsUndoAvailable] = useState(initialSavedGame?.isUndoAvailable ?? false);
  const [undoCount, setUndoCount] = useState(initialSavedGame?.undoCount ?? 0)
  const [movesCount, setMovesCount] = useState(initialSavedGame?.movesCount ?? 0)
  const [removeCount, setRemoveCount] = useState(initialSavedGame?.removeCount ?? 0)
  const [isRemoveMode, setIsRemoveMode] = useState(false)
  const [removingTileId, setRemovingTileId] = useState<number | null>(null)
  const [swapCount, setSwapCount] = useState(initialSavedGame?.swapCount ?? 0)
  const [isSwapMode, setIsSwapMode] = useState(false)
  const [selectedSwapTileId, setSelectedSwapTileId] = useState<number | null>(null)
  const [freezeCount, setFreezeCount] = useState(initialSavedGame?.freezeCount ?? 0)
  const [isFreezeArmed, setIsFreezeArmed] = useState(false)
  const [doubleCount, setDoubleCount] = useState(initialSavedGame?.doubleCount ?? 0)
  const [isDoubleMode, setIsDoubleMode] = useState(false)
  const [holdCount, setHoldCount] = useState(initialSavedGame?.holdCount ?? 0)
  const [heldTile, setHeldTile] = useState<number | null>(initialSavedGame?.heldTile ?? null)
  const [historyHeldTile, setHistoryHeldTile] = useState<number | null>(initialSavedGame?.historyHeldTile ?? null)
  const [isHoldMode, setIsHoldMode] = useState(false)
  const [isPlaceMode, setIsPlaceMode] = useState(false)
  const [boostCount, setBoostCount] = useState(initialSavedGame?.boostCount ?? 0)
  const [isBoostArmed, setIsBoostArmed] = useState(false)
  const [historyScore, setHistoryScore] = useState(initialSavedGame?.historyScore ?? 0);
  const [maxScore, setMaxScore] = useLocalStorage<Record<string, number>>("maxScore", { 2: 0 });
  const { scores: highScores, submit: submitRemoteHighScore, isLoading: isHighScoresLoading, isRemote: isHighScoresRemote } = useRemoteHighScores();
  const [isLeaderboardShown, setIsLeaderboardShown] = useState(false);
  const [isAchievementsShown, setIsAchievementsShown] = useState(false);
  const [pendingHighScore, setPendingHighScore] = useState(false);
  const [lastQualifyingEntry, setLastQualifyingEntry] = useState<HighScoreEntry | null>(null);
  const [lastQualifyingRadius, setLastQualifyingRadius] = useState<number | null>(null);
  const [serverResponse, fetchTiles] = useGameTiles([], initialRadius);
  const [theme, toggleTheme] = useTheme();
  const { isMuted, toggleMuted, play } = useSound();
  const viewport = useViewport();
  const boardRef = useRef<HTMLElement>(null);
  const restoredRef = useRef<boolean>(!!initialSavedGame);

  const playedWinRef = useRef<boolean>(initialSavedGame?.isWin ?? false);
  const playedGameOverRef = useRef<boolean>(false);
  const hasSubmittedHighScoreRef = useRef<boolean>(false);

  const mergeStreakRef = useRef<number>(0);

  const { unlockedIds, evaluate, queue, dismissToast } = useAchievements();
  const maxComboThisMoveRef = useRef<number>(0);
  const maxMergeStreakRef = useRef<number>(0);
  const revivedThisRunRef = useRef<boolean>(false);

  const granted = getGrantedCharges(radius, bestTile);
  const total = getTotalCharges(radius);
  const undosRemaining = Math.max(0, granted.undo - undoCount);
  const removesRemaining = Math.max(0, granted.removeTile - removeCount);
  const swapsRemaining = Math.max(0, granted.swap - swapCount);
  const freezesRemaining = Math.max(0, granted.freeze - freezeCount);
  const doublesRemaining = Math.max(0, granted.double - doubleCount);
  const holdsRemaining = Math.max(0, granted.hold - holdCount);
  const boostsRemaining = Math.max(0, granted.boost - boostCount);
  const isTargeting = isRemoveMode || isSwapMode || isDoubleMode || isHoldMode || isPlaceMode;
  const hasEmptyCell = tileSet.length < grid.filter((cell) => !isBlocked(cell)).length;
  const hasDoubleTargets = tileSet.some((t) => t.value <= DOUBLE_MAX_VALUE);

  const unusedPowerUps = undosRemaining + removesRemaining + swapsRemaining + freezesRemaining + doublesRemaining + holdsRemaining + boostsRemaining;
  const liveBonus = Math.round(score * UNUSED_POWER_UP_BONUS_RATE * unusedPowerUps);

  const powerUpBonus = bankedBonus ?? liveBonus;
  const finalScore = score + powerUpBonus;

  const SHARE_URL = "https://2048hexagon.com";

  const canPromptHighScore = (qualifyingScore: number): boolean => {
    if (isHighScoresRemote && (isHighScoresLoading || highScores[radius] === undefined)) {
      return false;
    }
    return qualifiesForHighScore(highScores, radius, qualifyingScore);
  };

  useEffect(() => {
    if (initialSavedGame) return;
    setGrid(createHexGrid(radius));
  }, []);

  useEffect(() => {
    const legacyValue = (maxScore as unknown as { value?: number }).value;
    if (typeof legacyValue === "number") {
      setMaxScore({ 1: legacyValue });
    }
  }, []);

  useEffect(() => {
    if (restoredRef.current) return;
    setTileSet(serverResponse);
    setIsMovementBlocked(false);
  }, [serverResponse]);

  useEffect(() => initAudioUnlock(), []);

  useEffect(() => {
    document.addEventListener("keydown", keyPressHandler);

    return () => {
      document.removeEventListener("keydown", keyPressHandler);
    };
  }, [tileSet, isMovementBlocked, score, isGameOver, isWin, isModalShown, isTargeting, isFreezeArmed, isBoostArmed, heldTile]);

  useEffect(() => {
    if (!isTargeting && !isFreezeArmed && !isBoostArmed) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsRemoveMode(false);
      setIsSwapMode(false);
      setSelectedSwapTileId(null);
      setIsHoldMode(false);
      setIsPlaceMode(false);
      setIsDoubleMode(false);
      setIsFreezeArmed(false);
      setIsBoostArmed(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isTargeting, isFreezeArmed, isBoostArmed]);

  useEffect(() => {
    if (isGameOver || isWin) {
      setIsRemoveMode(false);
      setIsSwapMode(false);
      setSelectedSwapTileId(null);
      setIsHoldMode(false);
      setIsPlaceMode(false);
      setIsDoubleMode(false);
      setIsFreezeArmed(false);
      setIsBoostArmed(false);
    }
  }, [isGameOver, isWin]);

  useEffect(() => {
    if (isDoubleMode && !hasDoubleTargets) setIsDoubleMode(false);
  }, [isDoubleMode, hasDoubleTargets]);

  const displayedScore = bankedBonus !== null ? finalScore : score;
  useEffect(() => {
    setMaxScore((prevState) => {
      const previousBest = prevState[radius] ?? 0;
      if (displayedScore <= previousBest) return prevState;
      return { ...prevState, [radius]: displayedScore };
    });
  }, [displayedScore, radius]);

  useEffect(() => {
    if (!isGameOver && !isWin) return;
    setMaxScore((prevState) => {
      const previousBest = prevState[radius] ?? 0;
      if (finalScore <= previousBest) return prevState;
      return { ...prevState, [radius]: finalScore };
    });
  }, [isGameOver, isWin, finalScore, radius]);

  useEffect(() => {
    if (!grid.length || !tileSet.length) return;
    const updatedGrid = [...grid];

    updatedGrid.forEach((block) => {
      if (!isBlocked(block)) block.value = 0;
      block.merged = false;
    });
    tileSet.forEach((tile) => {
      updatedGrid.forEach((block) => {
        if (block.x === tile.x && block.y === tile.y && block.z === tile.z) {
          block.value = tile.value;
          block.id = tile.id;
        }
      });
      tile.merged = false;
    });
    setGrid(updatedGrid);

    if (!validMovementsAvailable(tileSet, grid)) {
      setIsGameOver(true);
      setIsUndoAvailable(false);
      if (!playedGameOverRef.current) {
        playedGameOverRef.current = true;
        play("gameOver");
      }
    }
  }, [tileSet]);

  useEffect(() => {
    const reached = getReachedMilestones(radius, rewardedTileRef.current, bestTile);
    rewardedTileRef.current = bestTile;
    if (!reached.length) return;
    setRewardQueue((prev) => [
      ...prev,
      ...reached.map(({ tile, reward }) => {
        const powerUp = POWER_UPS.find((def) => def.id === reward)!;
        const Icon = POWER_UP_ICONS[reward];
        return {
          id: `reward-${tile}-${reward}`,
          label: `You reached ${tile}`,
          name: `+1 ${powerUp.label}`,
          description: powerUp.description,
          icon: <Icon size={28} />,
        };
      }),
    ]);
  }, [bestTile, radius]);

  useEffect(() => {
    if (!isWin) return;
    if (!playedWinRef.current) {
      playedWinRef.current = true;
      play("win");
    }

    setBankedBonus(liveBonus);
  }, [isWin]);

  useEffect(() => {
    if (!isGameOver && !isWin) return;
    if (pendingHighScore) return;
    if (hasSubmittedHighScoreRef.current) return;
    if (canPromptHighScore(finalScore)) {
      setPendingHighScore(true);
    }
  }, [isGameOver, isWin, finalScore, highScores, isHighScoresLoading, isHighScoresRemote, radius, pendingHighScore]);

  useEffect(() => {
    if (isGameOver) {
      clearSavedGame();
      return;
    }
    if (!tileSet.length || !grid.length) return;
    if (!historyTileSet.length) return;
    saveGame({
      tileSet,
      grid,
      score,
      radius,
      historyTileSet,
      historyScore,
      undoCount,
      isUndoAvailable,
      removeCount,
      swapCount,
      freezeCount,
      doubleCount,
      holdCount,
      heldTile,
      historyHeldTile,
      boostCount,
      isWin,
      hasKeptPlaying,
      bankedBonus: bankedBonus ?? undefined,
      movesCount,
      bestTile,
    });
  }, [tileSet, grid, score, radius, historyTileSet, historyScore, undoCount, isUndoAvailable, removeCount, swapCount, freezeCount, doubleCount, holdCount, heldTile, historyHeldTile, boostCount, isWin, hasKeptPlaying, bankedBonus, isGameOver, movesCount, bestTile]);

  const updateTile = (
    tile: gridElement,
    direction: string,
    grid: gridElement[],
    removeTiles: number[],
    mergeCounter: { count: number }
  ): gridElement => {
    const nextBlock = findNextBlock(tile, direction, grid);
    if (nextBlock === false || tile.merged) return tile;

    if (nextBlock.value > 0) {
      if (nextBlock.value === tile.value && !nextBlock.merged) {
        const currentBlock = grid.find(
          (block) =>
            tile.x === block.x && tile.y === block.y && tile.z === block.z
        );
        if (currentBlock) {
          currentBlock.value = 0;
          delete currentBlock.id;
        }
        const newValue = tile.value + nextBlock.value;
        mergeCounter.count += 1;
        setScore((prevScore) => prevScore + newValue);
        setBestTile((prev) => Math.max(prev, newValue));

        if (!hasKeptPlaying && newValue >= (WIN_TILE_BY_RADIUS[radius] ?? 2048)) setIsWin(true);
        tile.x = nextBlock.x;
        tile.y = nextBlock.y;
        tile.z = nextBlock.z;
        tile.merged = true;
        tile.value = newValue;

        if (nextBlock.id) removeTiles.push(nextBlock.id);
        nextBlock.value = tile.value;
        nextBlock.id = tile.id;
        nextBlock.merged = true;

        return updateTile(tile, direction, grid, removeTiles, mergeCounter);
      } else {
        return tile;
      }
    } else {
      const currentBlock = grid.find(
        (block) =>
          tile.x === block.x && tile.y === block.y && tile.z === block.z
      );
      if (currentBlock) {
        currentBlock.value = 0;
        delete currentBlock.id;
      }
      tile.x = nextBlock.x;
      tile.y = nextBlock.y;
      tile.z = nextBlock.z;
      nextBlock.value = tile.value;
      nextBlock.id = tile.id;

      return updateTile(tile, direction, grid, removeTiles, mergeCounter);
    }
  };

  const updateTilesPos = (direction: string) => {
    if (!validMovementsAvailable(tileSet, grid, [direction])) return;

    setIsMovementBlocked(true);
    setMovesCount((prev) => prev + 1);

    const clonedTileSet = structuredClone(tileSet);
    setHistoryTileSet(clonedTileSet);
    setHistoryScore(score);
    setHistoryHeldTile(heldTile);
    setIsUndoAvailable(true);

    const tilesToBeRemoved: number[] = [];
    const mergeCounter = { count: 0 };
    const sortedTileSet = sortTileSet(clonedTileSet, direction);
    const updatedTileSet: gridElement[] = sortedTileSet.map((tile) => {
      return updateTile(tile, direction, grid, tilesToBeRemoved, mergeCounter);
    });

    tilesToBeRemoved.forEach((tileId) => {
      updatedTileSet.splice(
        updatedTileSet.map((tile: gridElement) => tile.id).indexOf(tileId),
        1
      );
    });

    if (mergeCounter.count === 0) {
      mergeStreakRef.current = 0;
      play("move");
    } else {
      mergeStreakRef.current += 1;
      play("merge", { streak: mergeStreakRef.current });
      if (mergeCounter.count >= 2) play("combo", { combo: mergeCounter.count });
    }

    maxComboThisMoveRef.current = Math.max(maxComboThisMoveRef.current, mergeCounter.count);
    maxMergeStreakRef.current = Math.max(maxMergeStreakRef.current, mergeStreakRef.current);

    setTileSet(updatedTileSet);

    if (isFreezeArmed) {
      setFreezeCount((prev) => prev + 1);
      setIsFreezeArmed(false);
      setIsBoostArmed(false);
      setIsMovementBlocked(false);
      return;
    }

    const spawnValue = isBoostArmed ? BOOST_TILE_VALUE : undefined;
    if (isBoostArmed) {
      setBoostCount((prev) => prev + 1);
      setIsBoostArmed(false);
    }

    setTimeout(() => {
      restoredRef.current = false;
      fetchTiles(updatedTileSet, radius, spawnValue);
    }, 200);
  };

  useSwipe(boardRef, (direction) => {
    if (isMovementBlocked || isGameOver || isWin || isModalShown || isTargeting) return;
    updateTilesPos(direction);
  });

  const keyPressHandler = (event: KeyboardEvent): void => {
    if (event.repeat || isMovementBlocked || isGameOver || isWin || isModalShown || isTargeting) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
    }
    switch (event.key) {
      case "q":
      case "Q":
        updateTilesPos("northWest");
        break;
      case "w":
      case "W":
        updateTilesPos("north");
        break;
      case "e":
      case "E":
        updateTilesPos("northEast");
        break;
      case "a":
      case "A":
        updateTilesPos("southWest");
        break;
      case "s":
      case "S":
        updateTilesPos("south");
        break;
      case "d":
      case "D":
        updateTilesPos("southEast");
        break;
      case "ArrowUp":
        updateTilesPos("north");
        break;
      case "ArrowDown":
        updateTilesPos("south");
        break;
      case "ArrowLeft":
        updateTilesPos("northWest");
        break;
      case "ArrowRight":
        updateTilesPos("southEast");
        break;
    }
  };

  const resetGameHandler = (newRadius: number): void => {
    setScore(0);
    setBestTile(0);
    setRewardQueue([]);
    rewardedTileRef.current = 0;
    setIsGameOver(false);
    setIsUndoAvailable(false);
    setUndoCount(0)
    setMovesCount(0)
    setRemoveCount(0)
    setIsRemoveMode(false)
    setRemovingTileId(null)
    setSwapCount(0)
    setIsSwapMode(false)
    setSelectedSwapTileId(null)
    setIsHoldMode(false);
    setIsPlaceMode(false);
    setFreezeCount(0)
    setIsFreezeArmed(false)
    setIsBoostArmed(false);
    setDoubleCount(0)
    setHoldCount(0)
    setHeldTile(null)
    setHistoryHeldTile(null)
    setBoostCount(0)
    setIsDoubleMode(false)
    setRadius(newRadius);
    setGrid(createHexGrid(newRadius));
    setIsWin(false);
    setHasKeptPlaying(false);
    setBankedBonus(null);
    setIsModalShown(false);
    setPendingHighScore(false);
    setLastQualifyingEntry(null);
    setLastQualifyingRadius(null);
    playedWinRef.current = false;
    playedGameOverRef.current = false;
    hasSubmittedHighScoreRef.current = false;
    mergeStreakRef.current = 0;
    maxComboThisMoveRef.current = 0;
    maxMergeStreakRef.current = 0;
    revivedThisRunRef.current = false;
    clearSavedGame();
    saveLastRadius(newRadius);
    restoredRef.current = false;
    fetchTiles([], newRadius);
  };

  const submitHighScore = useCallback(
    async (name: string) => {
      const entry = await submitRemoteHighScore(radius, finalScore, name, {
        undosUsed: undoCount,
        removesUsed: removeCount,
        swapsUsed: swapCount,
        nonUsedPowerUpBonus: powerUpBonus,
        movesCount,
        bestTile,
      });
      if (entry) {
        setLastQualifyingEntry(entry);
        setLastQualifyingRadius(radius);
      }
      hasSubmittedHighScoreRef.current = true;
      setPendingHighScore(false);
      setIsLeaderboardShown(true);
    },
    [radius, finalScore, undoCount, removeCount, swapCount, powerUpBonus, movesCount, bestTile, submitRemoteHighScore]
  );

  const openLeaderboard = useCallback(() => {
    setIsLeaderboardShown(true);
  }, []);

  const dismissOverlay = useCallback(() => {
    setIsWin(false);
    setHasKeptPlaying(true);
  }, []);

  const handleTryAgain = useCallback(() => {
    resetGameHandler(radius);
  }, [radius]);

  const buildShareText = useCallback(() => {
    const target = WIN_TILE_BY_RADIUS[radius] ?? 2048;
    const headline = isWin
      ? `I reached ${target} on 2048 Hexagon with ${displayedScore} points in ${movesCount} move${movesCount === 1 ? "" : "s"}!`
      : `I'm playing 2048 Hexagon — ${displayedScore} points and counting!`;
    return `${headline} Can you beat me?`;
  }, [radius, isWin, displayedScore, movesCount]);

  const shareOnTwitter = useCallback(() => {
    const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(buildShareText())}&url=${encodeURIComponent(SHARE_URL)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }, [buildShareText]);

  const shareOnFacebook = useCallback(() => {
    const intent = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(SHARE_URL)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }, []);

  const undoHandler = useCallback(() => {

    if (isWin || isGameOver) return;
    setTileSet(historyTileSet);
    setScore(historyScore);
    setHeldTile(historyHeldTile);
    setIsUndoAvailable(false);
    setUndoCount(prev => prev + 1)
  }, [historyTileSet, historyScore, historyHeldTile, isWin, isGameOver]);

  // Undo charges left this run; a revive spends one charge to roll the
  // game-over board back to the move before the loss.

  useEffect(() => {
    if (!tileSet.length) return;
    evaluate({
      radius,
      bestTile,
      finalScore,
      movesCount,
      isWin,
      hasKeptPlaying,
      maxComboThisMove: maxComboThisMoveRef.current,
      maxMergeStreak: maxMergeStreakRef.current,
      revivedThisRun: revivedThisRunRef.current,
    });
  }, [bestTile, finalScore, movesCount, isWin, hasKeptPlaying, radius, tileSet.length, evaluate]);

  const canReviveWithUndo =
    isGameOver && !isWin && undosRemaining > 0 && historyTileSet.length > 0;

  const reviveWithUndo = useCallback(() => {
    if (!canReviveWithUndo) return;
    revivedThisRunRef.current = true;
    setTileSet(historyTileSet);
    setScore(historyScore);
    setHeldTile(historyHeldTile);
    setBankedBonus(null);
    setUndoCount((prev) => prev + 1);
    setIsUndoAvailable(false);
    setIsGameOver(false);
    setPendingHighScore(false);
    playedGameOverRef.current = false;
  }, [canReviveWithUndo, historyTileSet, historyScore, historyHeldTile]);

  const toggleRemoveMode = useCallback(() => {
    if (isWin || isGameOver || isMovementBlocked || movesCount === 0) return;
    setIsSwapMode(false);
    setSelectedSwapTileId(null);
    setIsHoldMode(false);
    setIsPlaceMode(false);
    setIsDoubleMode(false);
    setIsRemoveMode((prev) => !prev);
  }, [isWin, isGameOver, isMovementBlocked, movesCount]);

  const removeTileHandler = useCallback((tile: gridElement) => {
    if (tile.id == null) return;
    setRemoveCount((prev) => prev + 1);
    setIsRemoveMode(false);
    setRemovingTileId(tile.id);
    play("move");
    window.setTimeout(() => {
      setTileSet((prev) => prev.filter((t) => t.id !== tile.id));
      setRemovingTileId(null);
    }, 360);
  }, [play]);

  const toggleSwapMode = useCallback(() => {
    if (isWin || isGameOver || isMovementBlocked || movesCount === 0) return;
    setIsRemoveMode(false);
    setSelectedSwapTileId(null);
    setIsHoldMode(false);
    setIsPlaceMode(false);
    setIsDoubleMode(false);
    setIsSwapMode((prev) => !prev);
  }, [isWin, isGameOver, isMovementBlocked, movesCount]);

  const swapSelectHandler = useCallback((tile: gridElement) => {
    if (tile.id === undefined) return;
    setSelectedSwapTileId((prevSelected) => {
      if (prevSelected === null) return tile.id ?? null;
      if (prevSelected === tile.id) return null;

      setTileSet((prev) => {
        const first = prev.find((t) => t.id === prevSelected);
        const second = prev.find((t) => t.id === tile.id);
        if (!first || !second) return prev;
        return prev.map((t) => {
          if (t.id === first.id) return { ...t, x: second.x, y: second.y, z: second.z };
          if (t.id === second.id) return { ...t, x: first.x, y: first.y, z: first.z };
          return t;
        });
      });
      setSwapCount((prev) => prev + 1);
      setIsSwapMode(false);
      play("move");
      return null;
    });
  }, [play]);

  const toggleFreeze = useCallback(() => {
    if (isWin || isGameOver || isMovementBlocked || movesCount === 0) return;
    setIsRemoveMode(false);
    setIsSwapMode(false);
    setSelectedSwapTileId(null);
    setIsHoldMode(false);
    setIsPlaceMode(false);
    setIsDoubleMode(false);
    setIsBoostArmed(false);
    setIsFreezeArmed((prev) => !prev);
  }, [isWin, isGameOver, isMovementBlocked, movesCount]);

  const toggleDoubleMode = useCallback(() => {
    if (isWin || isGameOver || isMovementBlocked || movesCount === 0 || !hasDoubleTargets) return;
    setIsRemoveMode(false);
    setIsSwapMode(false);
    setSelectedSwapTileId(null);
    setIsHoldMode(false);
    setIsPlaceMode(false);
    setIsDoubleMode((prev) => !prev);
  }, [isWin, isGameOver, isMovementBlocked, movesCount, hasDoubleTargets]);

  const doubleTileHandler = useCallback((tile: gridElement) => {
    if (tile.id == null || tile.value > DOUBLE_MAX_VALUE) return;
    const newValue = tile.value * 2;
    setDoubleCount((prev) => prev + 1);
    setIsDoubleMode(false);
    setBestTile((prev) => Math.max(prev, newValue));
    if (!hasKeptPlaying && newValue >= (WIN_TILE_BY_RADIUS[radius] ?? 2048)) setIsWin(true);
    setTileSet((prev) => prev.map((t) => (t.id === tile.id ? { ...t, value: newValue } : t)));
    play("move");
  }, [hasKeptPlaying, radius, play]);

  const toggleHold = useCallback(() => {
    if (isWin || isGameOver || isMovementBlocked || movesCount === 0) return;
    setIsRemoveMode(false);
    setIsSwapMode(false);
    setSelectedSwapTileId(null);
    setIsDoubleMode(false);
    if (heldTile === null) setIsHoldMode((prev) => !prev);
    else setIsPlaceMode((prev) => !prev);
  }, [isWin, isGameOver, isMovementBlocked, movesCount, heldTile]);

  const holdTileHandler = useCallback((tile: gridElement) => {
    if (tile.id == null || tileSet.length < 2) return;
    setHeldTile(tile.value);
    setHoldCount((prev) => prev + 1);
    setIsHoldMode(false);
    setTileSet((prev) => prev.filter((t) => t.id !== tile.id));
    play("move");
  }, [tileSet.length, play]);

  const placeTileHandler = useCallback((cell: { x: number; y: number; z: number }) => {
    if (heldTile === null) return;
    const { x, y, z } = cell;
    setTileSet((prev) => [...prev, { x, y, z, value: heldTile, id: Math.random() }]);
    setHeldTile(null);
    setIsPlaceMode(false);
    play("move");
  }, [heldTile, play]);

  const toggleBoost = useCallback(() => {
    if (isWin || isGameOver || isMovementBlocked || movesCount === 0) return;
    setIsRemoveMode(false);
    setIsSwapMode(false);
    setSelectedSwapTileId(null);
    setIsDoubleMode(false);
    setIsHoldMode(false);
    setIsPlaceMode(false);
    setIsFreezeArmed(false);
    setIsBoostArmed((prev) => !prev);
  }, [isWin, isGameOver, isMovementBlocked, movesCount]);

  const dismissAnyToast = useCallback((id: string) => {
    setRewardQueue((prev) => prev.filter((toast) => toast.id !== id));
    dismissToast(id);
  }, [dismissToast]);

  const onNewGameHandler = useCallback(() => {
    setIsModalShown(true);
  }, []);

  return (
    <>
      {isModalShown && (
        <Modal setIsModalShown={setIsModalShown}>
          <NewGameModal resetGameHandler={resetGameHandler} currentRadius={radius} />
        </Modal>
      )}
      {isLeaderboardShown && (
        <Modal setIsModalShown={setIsLeaderboardShown} title="High Scores">
          <Leaderboard
            scores={highScores}
            highlightRadius={lastQualifyingRadius ?? undefined}
            highlightEntry={lastQualifyingEntry}
            isLoading={isHighScoresLoading}
          />
        </Modal>
      )}
      {isAchievementsShown && (
        <Modal setIsModalShown={setIsAchievementsShown} title="Achievements">
          <AchievementsPanel unlockedIds={unlockedIds} />
        </Modal>
      )}
      <AchievementToasts queue={[...rewardQueue, ...queue]} onDismiss={dismissAnyToast} />
      <AdSlot placement="top" />
      <AdSlot placement="desktop-left" />
      <AdSlot placement="desktop-right" />
      <div className={styles.wrapper}>
        <GameMenu
          scores={
            <>
              <Score
                title="Score"
                score={isGameOver ? finalScore : displayedScore}
              />
              <Score
                title="My Best"
                score={maxScore?.[radius] ?? 0}
              />
            </>
          }
          topScore={
            highScores[radius]?.[0] ? (
              <>
                Top score: <strong>{highScores[radius][0].score}</strong> by{" "}
                <strong>{highScores[radius][0].name}</strong>
              </>
            ) : undefined
          }
          theme={theme}
          onToggleTheme={toggleTheme}
          onHighScoresHandler={openLeaderboard}
          onAchievementsHandler={() => setIsAchievementsShown(true)}
          isMuted={isMuted}
          onToggleMuted={toggleMuted}
          onShareTwitter={shareOnTwitter}
          onShareFacebook={shareOnFacebook}
          isWin={isWin}
          isGameOver={isGameOver}
        />
        <Instructions radius={radius} collapsed={isWin || isGameOver} />
        <GameContainer
          ref={boardRef}
          tileSet={sortTileSetById(tileSet)}
          grid={grid}
          radius={radius}
          resetGameHandler={resetGameHandler}
          onTryAgain={handleTryAgain}
          isGameOver={isGameOver}
          isWin={isWin}
          dismissOverlay={dismissOverlay}
          viewport={viewport}
          pendingHighScore={pendingHighScore}
          score={finalScore}
          baseScore={score}
          powerUpBonus={powerUpBonus}
          unusedPowerUps={unusedPowerUps}
          movesCount={movesCount}
          onSubmitHighScore={submitHighScore}
          beatsHighScore={finalScore > (highScores[radius]?.[LEADERBOARD_SIZE - 1]?.score ?? 0)}
          isRemoveMode={isRemoveMode}
          onRemoveTile={removeTileHandler}
          removingTileId={removingTileId}
          isSwapMode={isSwapMode}
          selectedSwapTileId={selectedSwapTileId}
          onSwapSelect={swapSelectHandler}
          isDoubleMode={isDoubleMode}
          onDoubleTile={doubleTileHandler}
          isHoldMode={isHoldMode}
          onHoldTile={holdTileHandler}
          placeValue={isPlaceMode && heldTile !== null ? heldTile : undefined}
          onPlaceTile={placeTileHandler}
          isFreezeArmed={isFreezeArmed}
          canReviveWithUndo={canReviveWithUndo}
          undosRemaining={undosRemaining}
          onReviveWithUndo={reviveWithUndo}
        />
        <div
          className={`${styles.powerUpCollapsible} ${isWin || isGameOver ? styles.collapsed : ""}`}
          aria-hidden={isWin || isGameOver}
        >
          <PowerUpBar
            powerUps={{
              ...(total.undo > 0
                ? {
                    undo: {
                      onActivate: undoHandler,
                      disabled: !isUndoAvailable || isGameOver || isTargeting,
                      charges: undosRemaining,
                      maxCharges: granted.undo,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "undo"),
                    },
                  }
                : {}),
              ...(total.removeTile > 0
                ? {
                    removeTile: {
                      onActivate: toggleRemoveMode,
                      disabled: isGameOver || movesCount === 0,
                      charges: removesRemaining,
                      maxCharges: granted.removeTile,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "removeTile"),
                      active: isRemoveMode,
                    },
                  }
                : {}),
              ...(total.swap > 0
                ? {
                    swap: {
                      onActivate: toggleSwapMode,
                      disabled: isGameOver || movesCount === 0,
                      charges: swapsRemaining,
                      maxCharges: granted.swap,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "swap"),
                      active: isSwapMode,
                    },
                  }
                : {}),
              ...(total.freeze > 0
                ? {
                    freeze: {
                      onActivate: toggleFreeze,
                      disabled: isGameOver || movesCount === 0,
                      charges: freezesRemaining,
                      maxCharges: granted.freeze,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "freeze"),
                      active: isFreezeArmed,
                    },
                  }
                : {}),
              ...(total.double > 0
                ? {
                    double: {
                      onActivate: toggleDoubleMode,
                      disabled: isGameOver || movesCount === 0 || !hasDoubleTargets,
                      charges: doublesRemaining,
                      maxCharges: granted.double,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "double"),
                      active: isDoubleMode,
                    },
                  }
                : {}),
              ...(total.hold > 0
                ? {
                    hold: {
                      onActivate: toggleHold,
                      disabled:
                        isGameOver ||
                        movesCount === 0 ||
                        (heldTile === null ? tileSet.length < 2 : !hasEmptyCell),
                      charges: holdsRemaining,
                      maxCharges: granted.hold,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "hold"),
                      heldValue: heldTile ?? undefined,
                      active: isHoldMode || isPlaceMode,
                    },
                  }
                : {}),
              ...(total.boost > 0
                ? {
                    boost: {
                      onActivate: toggleBoost,
                      disabled: isGameOver || movesCount === 0,
                      charges: boostsRemaining,
                      maxCharges: granted.boost,
                      nextChargeAt: getNextMilestoneTile(radius, bestTile, "boost"),
                      active: isBoostArmed,
                    },
                  }
                : {}),
              newGame: {
                onActivate: onNewGameHandler,
              },
            }}
          />
        </div>
        {import.meta.env.DEV && (
          <div className={styles.devTools} data-testid="dev-tools">
            <button type="button" onClick={() => setIsWin(true)}>
              Dev: Win
            </button>
            <button type="button" onClick={() => setIsGameOver(true)}>
              Dev: Lose
            </button>
            <button type="button" onClick={() => setScore((prev) => prev + 1000)}>
              Dev: +1000
            </button>
          </div>
        )}
        <footer className={styles.footer}>
          Based on 2048 by{" "}
          <a
            href="https://play2048.co/"
            target="_blank"
            rel="noopener"
          >
            Gabriele Cirulli
          </a>
          {" · v"}{__APP_VERSION__}
        </footer>
      </div>
    </>
  );
};

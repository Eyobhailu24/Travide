import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { SponsorAd } from "../../../api/content";
import { useStrings } from "../../../i18n/strings";
import { useHomeContent } from "../../../styles/appearance";
import { usePalette } from "../../../styles/theme";
import { useSponsorFeed } from "../hooks/use-sponsor-feed";
import { pageAtOffset, sponsorDots } from "../sponsor-pagination";
import { SponsorCard } from "./sponsor-card";

const gap = 12;
const keyFor = (item: SponsorAd) => item.id;
const Separator = () => <View style={{ width: gap }} />;

export function SponsorAds() {
  const { t } = useStrings();
  const p = usePalette();
  const initial = useHomeContent().ads;
  const feed = useSponsorFeed(initial);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(1, windowWidth - 44));
  const [active, setActive] = useState(0);
  const list = useRef<FlatList<SponsorAd>>(null);
  const activeId = useRef<string | null>(null);
  const activeIndex = useRef(0);
  const previousStride = useRef(width + gap);
  const stride = width + gap;
  const height = Math.max(
    210,
    Math.min(280, width / 1.65),
    140 + Math.min(fontScale, 2) * 80,
  );
  const items = feed.items;
  useEffect(() => {
    const previous = activeIndex.current;
    const found = items.findIndex((item) => item.id === activeId.current);
    const next =
      found >= 0 ? found : Math.min(previous, Math.max(0, items.length - 1));
    activeId.current = items[next]?.id ?? null;
    activeIndex.current = next;
    setActive(next);
    if (previousStride.current !== stride || next !== previous)
      list.current?.scrollToOffset({ offset: next * stride, animated: false });
    previousStride.current = stride;
  }, [items, stride]);
  const settled = useCallback(
    (offset: number) => {
      const next = pageAtOffset(offset, stride, items.length);
      activeIndex.current = next;
      activeId.current = items[next]?.id ?? null;
      setActive(next);
    },
    [items, stride],
  );
  const render = useCallback(
    ({ item }: { item: SponsorAd }) => (
      <SponsorCard ad={item} width={width} height={height} />
    ),
    [width, height],
  );
  const layout = useCallback(
    (_data: unknown, index: number) => ({
      length: stride,
      offset: stride * index,
      index,
    }),
    [stride],
  );
  const dots = sponsorDots(active, items.length);
  if (!items.length) return null;
  return (
    <View
      style={{ marginHorizontal: 22, marginTop: 22, gap: 12 }}
      onLayout={({ nativeEvent }) => {
        if (nativeEvent.layout.width > 0) setWidth(nativeEvent.layout.width);
      }}
    >
      <FlatList
        ref={list}
        horizontal
        data={items}
        renderItem={render}
        keyExtractor={keyFor}
        style={{ height }}
        ItemSeparatorComponent={Separator}
        getItemLayout={layout}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        snapToInterval={stride}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        scrollEnabled={items.length > 1}
        bounces={false}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        removeClippedSubviews={Platform.OS === "android"}
        onMomentumScrollEnd={({ nativeEvent }) =>
          settled(nativeEvent.contentOffset.x)
        }
        onScrollEndDrag={({ nativeEvent }) => {
          if (nativeEvent.velocity?.x === 0)
            settled(nativeEvent.contentOffset.x);
        }}
        onEndReached={feed.loadMore}
        onEndReachedThreshold={1}
      />
      {(dots.length > 0 || feed.loading) && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            minHeight: 16,
          }}
        >
          {dots.length > 0 && (
            <View
              accessible
              accessibilityLabel={t("Current sponsor {index}", {
                index: active + 1,
              })}
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              {dots.map((dot) => (
                <View
                  key={dot.page}
                  style={{
                    width: dot.selected ? 18 : dot.small ? 4 : 6,
                    height: dot.small && !dot.selected ? 4 : 6,
                    borderRadius: 6,
                    backgroundColor: dot.selected ? p.foreground : p.border,
                  }}
                />
              ))}
            </View>
          )}
          {feed.loading && <ActivityIndicator size="small" color={p.muted} />}
        </View>
      )}
      {feed.error && (
        <Pressable
          accessibilityRole="button"
          onPress={feed.retry}
          hitSlop={8}
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: p.muted, fontSize: 12 }}>
            {t("Could not load sponsors. Tap to retry.")}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

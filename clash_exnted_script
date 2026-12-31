function main(config, profileName) {
  // 需要禁用的节点名前缀列表，后续可继续往里面加
  const blockPrefixes = [
  "直连",
  "中转|台湾3|协议1",
  "中转|美国3|协议3",
  "中转|香港4|协议1",
  "中转|香港4|协议2",
  "中转|香港1|协议3",
  "中转|香港2|协议3",
  "中转|香港4|协议3",
  "中转|香港3",
  "中转|日本3|协议1",
  "中转|日本4|协议1",
  "中转|日本3|协议2",
  "中转|日本4|协议2",
  "中转|新加坡3|协议1",
  "中转|新加坡4|协议1",
  "中转|新加坡3|协议2",
  "中转|新加坡1|协议3",
  "中转|台湾4|协议1",
  "中转|美国3|协议1",
  "中转|美国4|协议1",
  "中转|日本3|协议3",
  "中转|日本4|协议3",
  "中转|新加坡4|协议2",
  "中转|新加坡4|协议3",
  "中转|德国1|协议1",
  "中转|德国2|协议1",
  "中转|香港1|协议2", 
  "中转|美国2|协议1", 
  "中转|美国1|协议1"
];

  const removedNames = new Set();

  // 1. 从 proxies 中移除名字以列表中任意前缀开头的节点
  if (Array.isArray(config.proxies)) {
    config.proxies = config.proxies.filter((proxy) => {
      const name = proxy.name || "";
      const shouldRemove = blockPrefixes.some((prefix) =>
        name.startsWith(prefix)
      );

      if (shouldRemove) {
        removedNames.add(name);
        return false;
      }
      return true;
    });
  }

  // 2. 同步清理 proxy-groups 中对已删除节点的引用
  if (Array.isArray(config["proxy-groups"]) && removedNames.size > 0) {
    for (const group of config["proxy-groups"]) {
      if (Array.isArray(group.proxies)) {
        group.proxies = group.proxies.filter(
          (name) => !removedNames.has(name)
        );
      }
    }
  }

  return config;
}

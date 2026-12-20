(() => {
  const questions = [
    {
      id: "practice-qm-normalization",
      subject: "量子力学",
      chapter: "波函数",
      stem: "演示练习题，非真题。\n写出波函数归一化条件，并说明积分范围与使用坐标体积元时的检查要点。",
      glossEN: "Write the wavefunction normalization condition; state the integration range and what to check when using a coordinate volume element.",
      answerPoints: [
        {
          text: "归一化条件为全空间积分 ∫|ψ|²dτ = 1。",
          keywords: ["∫|ψ|²dτ", "归一化", "= 1", "=1"]
        },
        {
          text: "积分应遍及全空间，不能漏掉积分区域。",
          keywords: ["全空间"]
        },
        {
          text: "使用球坐标时体积元为 r²sinθ dr dθ dφ。",
          keywords: ["r²sinθ", "体积元"]
        }
      ],
      pitfall: "归一化积分漏掉积分区域或坐标系对应的体积元。",
      source: "波函数 ψ 的统计诠释：|ψ|² 是粒子在空间某点出现的概率密度；粒子必定在空间某处出现，故全空间积分 ∫|ψ|²dτ = 1，此即归一化条件。",
      examNote: "归一化先写条件式再算积分；注意积分遍及全空间，球坐标注意体积元 r²sinθ dr dθ dφ。",
      ladder: [
        {
          question: "你准备先写哪一项，再检查积分覆盖的范围和坐标体积元？",
          followUp: "先不算积分：这道题第一行应该写什么条件式？",
          checkpointGroups: [["归一化", "条件式", "∫|ψ|²", "积分等于1", "积分=1"]]
        },
        {
          question: "积分应覆盖哪个区域？使用球坐标时要检查哪一个量？",
          followUp: "粒子可能出现在空间的哪些地方？球坐标里 dτ 换成了什么？",
          checkpointGroups: [["全空间", "整个空间", "所有空间"], ["体积元", "r²sinθ", "r^2sinθ"]]
        },
        {
          question: "全空间积分 ∫|ψ|²dτ = 1。球坐标注意体积元 r²sinθ dr dθ dφ。现在把三点完整写出来：条件式、积分范围、体积元。",
          followUp: "照着上面的式子，补上积分范围和球坐标体积元这两句。",
          checkpointGroups: [["∫|ψ|²dτ", "归一化"], ["全空间"], ["r²sinθ", "体积元"]]
        }
      ]
    },
    {
      id: "practice-qm-schrodinger",
      subject: "量子力学",
      chapter: "薛定谔方程",
      stem: "演示练习题，非真题。\n写出定态薛定谔方程的空间部分，并列出求能量本征值时应说明的算符和条件。",
      glossEN: "Write the spatial part of the stationary Schrödinger equation; list the operator and conditions to state when finding energy eigenvalues.",
      answerPoints: [
        {
          text: "空间部分满足 Hφ = Eφ。",
          keywords: ["Hφ", "H φ", "本征方程"]
        },
        {
          text: "H 为哈密顿算符，E 为能量本征值。",
          keywords: ["哈密顿", "本征值"]
        },
        {
          text: "求解时应写出哈密顿量并施加边界条件。",
          keywords: ["边界条件"]
        }
      ],
      pitfall: "未写清哈密顿量和边界条件就直接判断能量本征值。",
      source: "定态指概率密度不随时间变化的状态，其波函数可写为 ψ(r,t) = φ(r)e^(-iEt/ℏ)；空间部分满足定态薛定谔方程 Hφ = Eφ，其中 H 为哈密顿算符，E 为能量本征值。",
      examNote: "解题先写出哈密顿量，再解本征方程并施加边界条件；注意定态要求势能不显含时间。",
      ladder: [
        {
          question: "求能量本征值时，你准备先明确哪个算符，以及还需交代哪类条件？",
          followUp: "能量本征值是哪个算符的本征值？解方程时还要满足什么条件？",
          checkpointGroups: [["哈密顿", "H"], ["边界条件", "边界"]]
        },
        {
          question: "先把哈密顿量作为待说明对象，再指出求解本征方程还需施加的条件。你会写出这两个检查点吗？",
          followUp: "两个检查点：一是算符叫什么，二是解要满足什么条件？",
          checkpointGroups: [["哈密顿"], ["边界条件", "边界"]]
        },
        {
          question: "空间部分满足定态薛定谔方程 Hφ = Eφ，其中 H 为哈密顿算符，E 为能量本征值。现在完整写出来：方程、H 与 E 的含义、求解时要交代的两件事。",
          followUp: "照着上面的方程，补上 H、E 的含义和边界条件这一句。",
          checkpointGroups: [["Hφ", "H φ"], ["哈密顿", "本征值"], ["边界条件", "边界"]]
        }
      ]
    },
    {
      id: "practice-math-integral",
      subject: "高等数学",
      chapter: "积分",
      stem: "演示练习题，非真题。\n定积分计算采用换元时，说明需要同步处理的项目，并写明最终结果的形式。",
      glossEN: "When using substitution for a definite integral, state what must be handled in sync and the form of the final result.",
      answerPoints: [
        {
          text: "依据被积函数结构选择换元等适用方法。",
          keywords: ["被积函数", "换元", "方法"]
        },
        {
          text: "换元时一致处理微分和积分限。",
          keywords: ["微分", "积分限", "上下限"]
        },
        {
          text: "定积分计算最终给出数值结果。",
          keywords: ["数值"]
        }
      ],
      pitfall: "换元后没有同步调整积分限，或把不定积分常数带入定积分结果。",
      source: "定积分可结合被积函数结构选择换元、分部积分或利用对称性等方法。换元时需一致处理微分和积分限，定积分计算最终给出数值结果。",
      examNote: "写出选用方法及适用形式，换元时同时改写上下限，最后用原积分区间和被积函数检查结果。",
      ladder: [
        {
          question: "换元之前，你会先依据被积函数结构选择什么？换元后有哪些项目要回头核对？",
          followUp: "先看被积函数的结构，你选哪种方法？换元之后哪两样东西跟着变？",
          checkpointGroups: [["被积函数", "结构", "换元", "方法"]]
        },
        {
          question: "请说出换元时要同步处理的两个项目，并说明最终答案应呈现什么形式。",
          followUp: "换了变量，微分 dx 变了，还有什么必须跟着变？定积分最后是一个数还是一个函数？",
          checkpointGroups: [["微分"], ["积分限", "上下限", "限"], ["数值", "一个数", "数字"]]
        },
        {
          question: "定积分可结合被积函数结构选择换元、分部积分或利用对称性等方法。换元时需一致处理微分和积分限，定积分计算最终给出数值结果。现在把三点完整写出来。",
          followUp: "照着上面这句，拆成三点写：选方法、同步处理什么、结果形式。",
          checkpointGroups: [["被积函数", "换元", "方法"], ["微分", "积分限", "上下限"], ["数值"]]
        }
      ]
    }
  ];

  const stuckTags = [
    { value: "概念不清", label: "Concept unclear" },
    { value: "计算失误", label: "Calculation error" },
    { value: "审题错误", label: "Misread the question" },
    { value: "方法不对", label: "Wrong method" }
  ];

  window.ASKBACK_QUESTIONS = questions;
  window.ASKBACK_STUCK_TAGS = stuckTags;
})();

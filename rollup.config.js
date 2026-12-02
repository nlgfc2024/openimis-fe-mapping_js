import babel from '@rollup/plugin-babel';
import pkg from './package.json';

export default {
  input: 'src/index.js',
  output: [{ file: pkg.module, format: 'es', sourcemap: true },
    { file: pkg.main, format: 'cjs', sourcemap: true }],
  external: [/^maplibre-gl($|\/)/, /^@babel\//, /^@material-ui\//, /^@openimis\//, /^react($|-)/],
  plugins: [babel({ exclude: 'node_modules/**', babelHelpers: 'runtime' })],
};

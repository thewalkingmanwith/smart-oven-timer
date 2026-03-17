import { useEffect, useState } from 'react';
import en from './en';
import tr from './tr';

const translations = {
  en,
  tr,
};

const foodTranslationKeys = {
  Pizza: 'foods.pizza',
  Chicken: 'foods.chicken',
  Salmon: 'foods.salmon',
  Potatoes: 'foods.potatoes',
  Cake: 'foods.cake',
  Steak: 'foods.steak',
  'Chicken Wings': 'foods.chickenWings',
  Vegetables: 'foods.vegetables',
  Bread: 'foods.bread',
  Lasagna: 'foods.lasagna',
  Shrimp: 'foods.shrimp',
};

let currentLanguage = 'en';
const listeners = new Set();

const getValueByPath = (source, key) =>
  key.split('.').reduce((value, part) => (value && value[part] !== undefined ? value[part] : undefined), source);

const interpolate = (template, params = {}) =>
  String(template).replace(/\{\{(.*?)\}\}/g, (_, key) => String(params[key.trim()] ?? ''));

export function getLanguage() {
  return currentLanguage;
}

export function setLanguage(language) {
  if (!translations[language] || language === currentLanguage) {
    return;
  }

  currentLanguage = language;
  listeners.forEach((listener) => listener(currentLanguage));
}

export function subscribeToLanguageChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function t(key, params) {
  const activeValue = getValueByPath(translations[currentLanguage], key);
  const fallbackValue = getValueByPath(translations.en, key);
  const resolvedValue = activeValue ?? fallbackValue ?? key;
  return interpolate(resolvedValue, params);
}

export function useTranslation() {
  const [language, setCurrentLanguage] = useState(currentLanguage);

  useEffect(() => subscribeToLanguageChange(setCurrentLanguage), []);

  return {
    language,
    t: (key, params) => {
      const activeValue = getValueByPath(translations[language], key);
      const fallbackValue = getValueByPath(translations.en, key);
      const resolvedValue = activeValue ?? fallbackValue ?? key;
      return interpolate(resolvedValue, params);
    },
  };
}

export function getLocalizedFoodName(foodName) {
  const key = foodTranslationKeys[foodName];
  return key ? t(key) : foodName;
}
